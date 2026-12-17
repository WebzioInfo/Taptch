import { BadRequestException } from '@nestjs/common';
import type { CompiledTemplatePackage } from '../../database/schema/profiles';

export const MAX_TEMPLATE_HTML_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_TEMPLATE_CSS_BYTES = 2 * 1024 * 1024; // 2 MB

export interface CompileTemplateInput {
  html: string;
  css: string;
  strictRejectScripts?: boolean;
}

export interface CompileTemplateResult {
  compiledPackage: CompiledTemplatePackage;
  errors: string[];
  warnings: string[];
  errorLine?: number | null;
}

const FORBIDDEN_HTML_TAGS_REGEX = /<\s*(script|iframe|object|embed|applet|base|meta\s+[^>]*http-equiv)\b[^>]*>([\s\S]*?<\s*\/\s*\1\s*>)?/gi;
const INLINE_EVENT_HANDLER_REGEX = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URI_REGEX = /(href|src|action|formaction|poster|xlink:href)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"']*\2/gi;
const DANGEROUS_CSS_REGEX = /(?:expression\s*\(|-moz-binding\s*:|behavior\s*:|javascript\s*:|vbscript\s*:)/gi;

/**
 * Compiles, sanitizes, and validates uploaded HTML + CSS into a reusable,
 * scoped Taptch profile template package.
 */
export function compileProfileTemplate(input: CompileTemplateInput): CompileTemplateResult {
  const rawHtml = (input.html || '').trim();
  const rawCss = (input.css || '').trim();
  const errors: string[] = [];
  const warnings: string[] = [];
  let errorLine: number | null = null;

  if (!rawHtml) {
    errors.push('HTML template content is required.');
    errorLine = 1;
  }
  if (Buffer.byteLength(rawHtml, 'utf8') > MAX_TEMPLATE_HTML_BYTES) {
    errors.push('HTML exceeds maximum allowed size of 2 MB.');
  }
  if (Buffer.byteLength(rawCss, 'utf8') > MAX_TEMPLATE_CSS_BYTES) {
    errors.push('CSS exceeds maximum allowed size of 2 MB.');
  }

  // Validate balanced Handlebars block tags ({{#if}} / {{/if}}, {{#each}} / {{/each}})
  if (rawHtml) {
    const stack: Array<{ tag: 'if' | 'each'; line: number }> = [];
    const lines = (input.html || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      const lineText = lines[i];
      const tagMatches = lineText.matchAll(/\{\{\s*(#if|#each|\/if|\/each)\b[^}]*\}\}/g);
      for (const m of tagMatches) {
        const token = m[1];
        if (token === '#if' || token === '#each') {
          stack.push({ tag: token === '#if' ? 'if' : 'each', line: lineNo });
        } else if (token === '/if' || token === '/each') {
          const expected = token === '/if' ? 'if' : 'each';
          const top = stack[stack.length - 1];
          if (!top) {
            errors.push(`Syntax error: unexpected {{${token}}} at line ${lineNo}`);
            if (errorLine === null) errorLine = lineNo;
          } else if (top.tag !== expected) {
            errors.push(
              `Syntax error: expected {{/${top.tag}}} (opened at line ${top.line}) before {{${token}}} at line ${lineNo}`,
            );
            if (errorLine === null) errorLine = lineNo;
            stack.pop();
          } else {
            stack.pop();
          }
        }
      }
    }
    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1];
      errors.push(`Syntax error: unclosed {{#${unclosed.tag}}} block at line ${unclosed.line}`);
      if (errorLine === null) errorLine = unclosed.line;
    }
  }

  // Check for executable scripts or unsafe markup
  const hasScriptTag = /<\s*script\b/i.test(rawHtml);
  const hasInlineEvent = /<[^>]*\son[a-z]+\s*=/i.test(rawHtml);
  const hasJsUri = /(?:javascript|vbscript)\s*:/i.test(rawHtml) || /(?:javascript|vbscript)\s*:/i.test(rawCss);
  const hasCssExpr = DANGEROUS_CSS_REGEX.test(rawCss);
  DANGEROUS_CSS_REGEX.lastIndex = 0;

  if (hasScriptTag) {
    if (input.strictRejectScripts) {
      errors.push('Executable <script> tags are not permitted in uploaded templates.');
    } else {
      warnings.push('Executable <script> tags were detected and stripped for security.');
    }
  }
  if (hasInlineEvent) {
    if (input.strictRejectScripts) {
      errors.push('Inline event handlers are not permitted in uploaded templates.');
    } else {
      warnings.push('Inline event handlers (on*) were detected and stripped.');
    }
  }
  if (hasJsUri || hasCssExpr) {
    if (input.strictRejectScripts) {
      errors.push('Unsafe javascript:/vbscript: URIs or CSS expressions are not permitted.');
    } else {
      warnings.push('Unsafe URI or CSS expression was stripped.');
    }
  }

  // Extract inline <style> blocks from HTML so they are scoped alongside uploaded CSS
  const extractedStyles: string[] = [];
  let workingHtml = rawHtml.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, cssBody) => {
    if (cssBody && cssBody.trim()) {
      extractedStyles.push(cssBody.trim());
    }
    return '';
  });

  // Extract <body ...> classes if full HTML document was uploaded
  let bodyClass = '';
  const bodyOpenMatch = workingHtml.match(/<body\b([^>]*)>/i);
  if (bodyOpenMatch) {
    const classMatch = bodyOpenMatch[1].match(/class\s*=\s*["']([^"']*)["']/i);
    if (classMatch) {
      bodyClass = classMatch[1].trim();
    }
  }

  // Strip document shell tags (<!DOCTYPE>, <html>, <head>, <body>)
  workingHtml = workingHtml
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '')
    .replace(/<\/?\s*(?:html|body)\b[^>]*>/gi, '')
    .trim();

  // Sanitize HTML
  let sanitizedHtml = workingHtml
    .replace(FORBIDDEN_HTML_TAGS_REGEX, '')
    .replace(INLINE_EVENT_HANDLER_REGEX, '')
    .replace(DANGEROUS_URI_REGEX, '$1=$2#$2');

  if (bodyClass) {
    sanitizedHtml = `<div class="${escapeAttr(bodyClass)}">${sanitizedHtml}</div>`;
  }

  // Combine CSS + extracted <style> blocks
  const combinedRawCss = [rawCss, ...extractedStyles].filter(Boolean).join('\n\n');
  const cleanCss = combinedRawCss.replace(DANGEROUS_CSS_REGEX, '/* blocked */');
  const scopedCss = scopeTemplateCss(cleanCss);

  // Detect relative / potentially broken asset paths
  const assetMatches = Array.from(
    sanitizedHtml.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi),
  );
  for (const m of assetMatches) {
    const val = (m[1] || '').trim();
    if (
      val &&
      !val.startsWith('http://') &&
      !val.startsWith('https://') &&
      !val.startsWith('data:image/') &&
      !val.startsWith('mailto:') &&
      !val.startsWith('tel:') &&
      !val.startsWith('#') &&
      !val.startsWith('/') &&
      !val.includes('{{')
    ) {
      warnings.push(`Relative asset reference "${val}" may not resolve in production. Use an HTTPS URL or dynamic binding.`);
    }
  }

  // Detect all dynamic bindings
  const bindings = new Set<string>();
  for (const match of sanitizedHtml.matchAll(/\{\{\s*([#\/]?[a-zA-Z0-9_.]+(?:\s+[a-zA-Z0-9_.]+)?)\s*\}\}/g)) {
    const token = match[1].trim();
    if (!token.startsWith('/')) {
      bindings.add(token);
    }
  }

  return {
    compiledPackage: {
      sanitizedHtml,
      scopedCss,
      rawCss: cleanCss,
      detectedBindings: Array.from(bindings),
      warnings,
      compiledAt: new Date().toISOString(),
    },
    errors,
    warnings,
    errorLine,
  };
}

export function assertValidCompiledTemplate(input: CompileTemplateInput): CompiledTemplatePackage {
  const result = compileProfileTemplate({ ...input, strictRejectScripts: true });
  if (result.errors.length > 0) {
    throw new BadRequestException(result.errors.join(' '));
  }
  return result.compiledPackage;
}

/**
 * Scopes CSS selectors under `.taptch-tpl-root` so template styles never leak
 * into the Admin Console, Profile Studio, or other profiles.
 */
export function scopeTemplateCss(css: string): string {
  if (!css.trim()) return '';
  // Replace :root / body / html selectors with .taptch-tpl-root
  return css
    .replace(/(^|[\s,}])(?::root|html|body)(?=[\s,{.:#\[])/gi, '$1.taptch-tpl-root')
    .replace(/@import\s+url\s*\(\s*["']?\s*(?!https:\/\/)[^)]+\)\s*;?/gi, '/* blocked non-https import */');
}

function escapeAttr(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function escapeHtml(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeUrl(url: unknown): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

/**
 * Renders a compiled HTML+CSS template with real or sample Taptch profile data.
 * Uses safe Mustache-style replacement with HTML escaping and zero eval().
 */
export function renderTemplateWithData(
  htmlTemplate: string,
  data: Record<string, unknown>,
): string {
  let output = htmlTemplate;

  // 1. Handle {{#each key}}...{{/each}} blocks
  output = output.replace(
    /\{\{#each\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/each\}\}/g,
    (_m, key: string, inner: string) => {
      const list = data[key];
      if (!Array.isArray(list) || list.length === 0) return '';
      return list
        .map((item) => {
          if (item && typeof item === 'object') {
            return renderFlatAndConditionals(inner, item as Record<string, unknown>, data);
          }
          return renderFlatAndConditionals(inner, { this: item }, data);
        })
        .join('');
    },
  );

  // 2. Handle top-level {{#if key}}...{{/if}} and {{key}}
  output = renderFlatAndConditionals(output, data, data);
  return output;
}

function renderFlatAndConditionals(
  template: string,
  scope: Record<string, unknown>,
  root: Record<string, unknown>,
): string {
  let out = template;

  // {{#if field}}...{{/if}}
  out = out.replace(
    /\{\{#if\s+([a-zA-Z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_m, key: string, inner: string) => {
      const val = key in scope ? scope[key] : root[key];
      const truthy = Array.isArray(val) ? val.length > 0 : Boolean(val && String(val).trim() !== '');
      return truthy ? renderFlatAndConditionals(inner, scope, root) : '';
    },
  );

  // {{field}}
  out = out.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_m, key: string) => {
    const val = key in scope ? scope[key] : root[key];
    if (val === null || val === undefined) return '';
    const lowerKey = key.toLowerCase();
    if (lowerKey.endsWith('url') || lowerKey === 'website' || lowerKey === 'businesswebsite' || lowerKey === 'businesslogo') {
      return escapeHtml(sanitizeUrl(val));
    }
    return escapeHtml(val);
  });

  return out;
}

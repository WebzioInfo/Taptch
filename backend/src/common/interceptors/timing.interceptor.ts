import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AsyncLocalStorage } from 'async_hooks';

export const requestQueryStore = new AsyncLocalStorage<{ queryCount: number }>();

export function incrementRequestQueryCount() {
  const store = requestQueryStore.getStore();
  if (store) {
    store.queryCount += 1;
  }
}

@Injectable()
export class TimingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();
    const started = performance.now();
    const store = { queryCount: 0 };

    return new Observable((subscriber) => {
      requestQueryStore.run(store, () => {
        next
          .handle()
          .pipe(
            tap({
              next: () => {
                const ms = (performance.now() - started).toFixed(1);
                const status = res?.statusCode ?? 200;
                this.logger.log(
                  `${req?.method} ${req?.route?.path || req?.url} ${status} ${ms}ms dbQueries=${store.queryCount}`,
                );
              },
              error: (err) => {
                const ms = (performance.now() - started).toFixed(1);
                const status = err?.status || res?.statusCode || 500;
                this.logger.warn(
                  `${req?.method} ${req?.route?.path || req?.url} ${status} ${ms}ms dbQueries=${store.queryCount}`,
                );
              },
            }),
          )
          .subscribe(subscriber);
      });
    });
  }
}

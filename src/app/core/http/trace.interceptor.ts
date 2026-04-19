import { HttpInterceptorFn } from '@angular/common/http';

export const traceInterceptor: HttpInterceptorFn = (req, next) => {
  const tracedReq = req.clone({
    setHeaders: {
      'X-Trace-Id': crypto.randomUUID(),
    },
  });

  return next(tracedReq);
};

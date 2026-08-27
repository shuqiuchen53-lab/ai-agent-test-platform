import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** 包装异步 Express 处理器，捕获异常交给错误中间件 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};

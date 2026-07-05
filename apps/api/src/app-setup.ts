import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, INestApplication, ValidationPipe } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import cookieParser from "cookie-parser";
import type { Response } from "express";

/** Maps known Prisma errors to proper HTTP statuses instead of generic 500s. */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception.code === "P2025") {
      response.status(HttpStatus.NOT_FOUND).json({ statusCode: 404, message: "Resource not found.", error: "Not Found" });
      return;
    }
    if (exception.code === "P2002") {
      response.status(HttpStatus.CONFLICT).json({ statusCode: 409, message: "A record with the same unique value already exists.", error: "Conflict" });
      return;
    }
    if (exception.code === "P2003") {
      response.status(HttpStatus.BAD_REQUEST).json({ statusCode: 400, message: "Related record does not exist.", error: "Bad Request" });
      return;
    }
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ statusCode: 500, message: "Internal server error" });
  }
}

/** Shared HTTP configuration used by main.ts and by integration tests. */
export function configureApp(app: INestApplication) {
  app.use(cookieParser());
  app.enableCors({
    origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
    credentials: true
  });
  app.setGlobalPrefix("api");
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new PrismaExceptionFilter());
  return app;
}

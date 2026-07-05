import { Body, CanActivate, Controller, ExecutionContext, ForbiddenException, Get, Injectable, Post, Req, Res, SetMetadata, UnauthorizedException, UseGuards } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { compare } from "bcryptjs";
import type { Request, Response } from "express";
import { LoginDto } from "./dto";
import { PrismaService } from "./prisma.service";

type Role = "customer" | "operator" | "admin";

export const ROLES_KEY = "roles";
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export type RequestWithUser = Request & { user: { id: string; email: string; role: Role; name: string } };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const header = request.headers.authorization?.replace("Bearer ", "");
    const token = header || request.cookies?.acl_session;
    if (!token) throw new UnauthorizedException("Authentication required.");
    try {
      request.user = this.jwt.verify(token);
      return true;
    } catch {
      throw new UnauthorizedException("Session expired or invalid.");
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const required = Reflect.getMetadata(ROLES_KEY, context.getHandler()) as Role[] | undefined;
    if (!required?.length) return true;
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (!required.includes(request.user.role)) throw new ForbiddenException("You do not have permission to access this resource.");
    return true;
  }
}

/**
 * Ensures the user referenced by the token still exists in the database.
 * Protects flows that write data after a /dev/reset invalidated previous users.
 */
@Injectable()
export class ExistingUserGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = await this.prisma.user.findUnique({ where: { id: request.user.id } });
    if (!user) throw new UnauthorizedException("Session user no longer exists. Sign in again.");
    return true;
  }
}

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  @Post("login")
  @ApiOperation({ summary: "Sign in with a seeded user", description: "Returns a JWT and also sets the httpOnly cookie acl_session used by the web UI." })
  @ApiResponse({
    status: 201,
    description: "Authenticated session.",
    schema: {
      example: {
        token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
        user: { id: "user-customer", email: "customer@acl.local", role: "customer", name: "Carla Customer" }
      }
    }
  })
  @ApiResponse({ status: 401, description: "Invalid email or password." })
  @ApiResponse({ status: 400, description: "Malformed payload (validation error)." })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const user = await this.prisma.user.findUnique({ where: { email: body.email } });
    if (!user || !(await compare(body.password, user.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password.");
    }
    const ttlSeconds = process.env.NODE_ENV !== "production" && body.ttlSeconds ? body.ttlSeconds : 2 * 60 * 60;
    const payload = { id: user.id, email: user.email, role: user.role, name: user.name };
    const token = await this.jwt.signAsync(payload, { expiresIn: ttlSeconds });
    response.cookie("acl_session", token, { httpOnly: true, sameSite: "lax", maxAge: ttlSeconds * 1000 });
    return { token, user: payload };
  }

  @Post("logout")
  @ApiOperation({ summary: "Sign out", description: "Clears the acl_session cookie." })
  @ApiResponse({ status: 201, schema: { example: { ok: true } } })
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie("acl_session");
    return { ok: true };
  }

  @Get("me")
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Current authenticated user" })
  @ApiResponse({
    status: 200,
    schema: { example: { id: "user-customer", email: "customer@acl.local", role: "customer", name: "Carla Customer" } }
  })
  @ApiResponse({ status: 401, description: "Missing, invalid or expired session." })
  me(@Req() request: RequestWithUser) {
    return request.user;
  }
}

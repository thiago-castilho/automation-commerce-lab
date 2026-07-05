import "reflect-metadata";
import "./env";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { configureApp } from "./app-setup";

async function bootstrap() {
  const app = configureApp(await NestFactory.create(AppModule));

  const config = new DocumentBuilder()
    .setTitle("Automation Commerce Lab API")
    .setDescription("REST API for an independent e-commerce target application used in automation POCs.")
    .setVersion("0.1.0")
    .addBearerAuth()
    .build();
  SwaggerModule.setup("docs", app, SwaggerModule.createDocument(app, config));

  await app.listen(Number(process.env.API_PORT || 4000), "0.0.0.0");
}

void bootstrap();

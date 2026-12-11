import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { MailModule } from './common/mailer.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { SesionGuard } from './modules/auth/guards/sesion.guard';
import { RolesGuard } from './modules/auth/guards/roles.guard';
import { CatalogModule } from './modules/catalog/catalog.module';
import { ContactModule } from './modules/contact/contact.module';
import { ProductosModule } from './modules/productos/productos.module';
import { ProveedoresModule } from './modules/proveedores/proveedores.module';
import { ClientesModule } from './modules/clientes/clientes.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';
import { ComprasModule } from './modules/compras/compras.module';
import { VentasModule } from './modules/ventas/ventas.module';
import { CotizacionesModule } from './modules/cotizaciones/cotizaciones.module';
import { AuditoriaModule } from './modules/auditoria/auditoria.module';
import { AuditoriaInterceptor } from './modules/auditoria/auditoria.interceptor';
import { InventarioModule } from './modules/inventario/inventario.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    MailModule,
    PrismaModule,
    AuthModule,
    CatalogModule,
    ContactModule,
    ProductosModule,
    ProveedoresModule,
    ClientesModule,
    UsuariosModule,
    ComprasModule,
    VentasModule,
    CotizacionesModule,
    InventarioModule,
    DashboardModule,
    AuditoriaModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: SesionGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditoriaInterceptor },
  ],
})
export class AppModule {}

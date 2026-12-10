-- AlterTable
ALTER TABLE `cotizaciones` ADD COLUMN `notas` TEXT NULL,
    ADD COLUMN `valida_hasta` DATETIME(3) NULL,
    ADD COLUMN `venta_id` INTEGER NULL,
    MODIFY `estado` ENUM('PENDIENTE', 'VENDIDA', 'ANULADA') NOT NULL DEFAULT 'PENDIENTE';

-- CreateIndex
CREATE UNIQUE INDEX `cotizaciones_venta_id_key` ON `cotizaciones`(`venta_id`);

-- AddForeignKey
ALTER TABLE `cotizaciones` ADD CONSTRAINT `cotizaciones_venta_id_fkey` FOREIGN KEY (`venta_id`) REFERENCES `ventas`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE `auditoria` ADD COLUMN `actor_correo` VARCHAR(160) NULL,
    ADD COLUMN `ip` VARCHAR(60) NULL,
    ADD COLUMN `metodo` VARCHAR(10) NULL,
    ADD COLUMN `ruta` VARCHAR(255) NULL,
    MODIFY `actor_id` VARCHAR(36) NULL;

-- AlterTable
ALTER TABLE `compras` ADD COLUMN `anulada_en` DATETIME(3) NULL,
    ADD COLUMN `motivo_anulacion` VARCHAR(255) NULL;

-- AlterTable
ALTER TABLE `ventas` ADD COLUMN `anulada_en` DATETIME(3) NULL,
    ADD COLUMN `motivo_anulacion` VARCHAR(255) NULL;

-- CreateIndex
CREATE INDEX `auditoria_creado_en_idx` ON `auditoria`(`creado_en`);

-- AlterTable
ALTER TABLE `ventas` ADD COLUMN `vendedor_id` VARCHAR(36) NULL;

-- CreateIndex
CREATE INDEX `ventas_vendedor_id_idx` ON `ventas`(`vendedor_id`);

-- AddForeignKey
ALTER TABLE `ventas` ADD CONSTRAINT `ventas_vendedor_id_fkey` FOREIGN KEY (`vendedor_id`) REFERENCES `usuarios`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

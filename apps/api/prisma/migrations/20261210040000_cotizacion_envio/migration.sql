-- AlterTable
ALTER TABLE `cotizaciones` ADD COLUMN `enviada_a` VARCHAR(160) NULL,
    ADD COLUMN `enviada_en` DATETIME(3) NULL;

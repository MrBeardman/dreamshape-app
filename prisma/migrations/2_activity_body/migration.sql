-- CreateTable
CREATE TABLE `daily_activity` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `date` VARCHAR(32) NOT NULL,
    `steps` INTEGER NOT NULL DEFAULT 0,
    `active_kcal` INTEGER NULL,
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `daily_activity_user_id_date_key`(`user_id`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `body_measurements` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `date` VARCHAR(32) NOT NULL,
    `source` VARCHAR(16) NOT NULL DEFAULT 'manual',
    `waist_cm` DECIMAL(12, 4) NULL,
    `weight_kg` DECIMAL(12, 4) NULL,
    `body_fat_pct` DECIMAL(12, 4) NULL,
    `muscle_kg` DECIMAL(12, 4) NULL,
    `visceral_fat` DECIMAL(12, 4) NULL,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `body_measurements_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `daily_activity` ADD CONSTRAINT `daily_activity_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `body_measurements` ADD CONSTRAINT `body_measurements_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

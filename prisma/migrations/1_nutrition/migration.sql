-- AlterTable
ALTER TABLE `profiles` ADD COLUMN `nutrition_goals` JSON NULL;

-- CreateTable
CREATE TABLE `foods` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `brand` VARCHAR(255) NULL,
    `unit` VARCHAR(2) NOT NULL DEFAULT 'g',
    `calories_per_100` DECIMAL(12, 4) NOT NULL DEFAULT 0,
    `protein_per_100` DECIMAL(12, 4) NOT NULL DEFAULT 0,
    `carbs_per_100` DECIMAL(12, 4) NOT NULL DEFAULT 0,
    `fat_per_100` DECIMAL(12, 4) NOT NULL DEFAULT 0,
    `sat_fat_per_100` DECIMAL(12, 4) NOT NULL DEFAULT 0,
    `sugar_per_100` DECIMAL(12, 4) NOT NULL DEFAULT 0,
    `fiber_per_100` DECIMAL(12, 4) NOT NULL DEFAULT 0,
    `portions` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `foods_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `recipes` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `items` JSON NOT NULL,
    `notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `recipes_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `foods` ADD CONSTRAINT `foods_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `recipes` ADD CONSTRAINT `recipes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

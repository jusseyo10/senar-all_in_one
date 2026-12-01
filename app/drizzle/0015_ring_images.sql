ALTER TABLE `accessories` ADD COLUMN `image_path` text DEFAULT '' NOT NULL;
UPDATE `accessories` SET `image_path` = '/image/namu_ring_01.webp' WHERE `base_name` = '부활의 반지';
UPDATE `accessories` SET `image_path` = '/image/namu_ring_02.webp' WHERE `base_name` = '불사의 반지';
UPDATE `accessories` SET `image_path` = '/image/namu_ring_03.webp' WHERE `base_name` = '권능의 반지';

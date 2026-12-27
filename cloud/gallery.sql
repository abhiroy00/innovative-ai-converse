CREATE TABLE IF NOT EXISTS shop_angles(account TEXT NOT NULL,sku TEXT NOT NULL,position INTEGER NOT NULL,photo TEXT UNIQUE NOT NULL,PRIMARY KEY(account,sku,position));
CREATE TRIGGER IF NOT EXISTS shop_delete_angles AFTER DELETE ON shop_items BEGIN DELETE FROM shop_angles WHERE account=OLD.account AND sku=OLD.sku; END;
CREATE TRIGGER IF NOT EXISTS shop_angle_cleanup AFTER DELETE ON shop_angles BEGIN DELETE FROM shop_photos WHERE id=OLD.photo; END;

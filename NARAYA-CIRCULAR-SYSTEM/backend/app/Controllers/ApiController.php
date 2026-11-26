<?php
require_once __DIR__ . '/../Core/Database.php';
require_once __DIR__ . '/../Core/Response.php';
require_once __DIR__ . '/../Core/Auth.php';
class ApiController {
  private static function db(): PDO { return Database::connection(); }
  private static function user(): array { return Auth::requireUser(); }
  private static function organizationId(array $u): int {
    $q=self::db()->prepare('SELECT organization_id FROM users WHERE id=?'); $q->execute([$u['id']]); return (int)$q->fetchColumn();
  }
  public static function dashboard(string $org): void {
    $u=self::user(); if($u['organization']!==$org && $u['role']!=='super_admin') Response::json(['error'=>'Forbidden'],403);
    $orgId=self::organizationId($u); $d=self::db();
    $data=['organization'=>$org];
    if($org==='naraya-farm') {
      $data['product_count']=(int)$d->query('SELECT COUNT(*) FROM products')->fetchColumn();
      $data['low_stock']=$d->query('SELECT id,name,stock,unit FROM products WHERE stock<=low_stock_threshold')->fetchAll();
      $data['pending_orders']=(int)$d->query("SELECT COUNT(*) FROM orders WHERE status='pending'")->fetchColumn();
      $data['compost_received_kg']=(float)$d->query('SELECT COALESCE(SUM(quantity_kg),0) FROM compost_distributions')->fetchColumn();
    } elseif($org==='hotel-kencana') {
      $data['orders']=$d->query('SELECT id,order_code,status,total_amount,created_at FROM orders ORDER BY id DESC LIMIT 10')->fetchAll();
      $data['waste_pending']=(int)$d->query("SELECT COUNT(*) FROM waste_shipments WHERE status IN ('recorded','scheduled')")->fetchColumn();
      $data['waste_total_kg']=(float)$d->query('SELECT COALESCE(SUM(weight_kg),0) FROM waste_shipments')->fetchColumn();
    } elseif($org==='rumah-kompos') {
      $data['incoming_waste_kg']=(float)$d->query('SELECT COALESCE(SUM(weight_kg),0) FROM waste_shipments WHERE status IN (\'received\',\'processing\',\'processed\')')->fetchColumn();
      $data['active_batches']=$d->query("SELECT id,batch_code,input_weight_kg,status,started_at,estimated_finished_at FROM compost_batches WHERE status IN ('created','processing') ORDER BY id DESC")->fetchAll();
      $data['ready_compost_kg']=(float)$d->query("SELECT COALESCE(SUM(output_weight_kg),0) FROM compost_batches WHERE status='ready_for_distribution'")->fetchColumn();
    } else Response::json(['error'=>'Unknown organization'],404);
    Response::json($data);
  }
  public static function products(string $method, ?int $id=null): void {
    $u=self::user(); if(!in_array($u['organization'],['naraya-farm','hotel-kencana']) && $u['role']!=='super_admin') Response::json(['error'=>'Forbidden'],403);
    $d=self::db();
    if($method==='GET') {
      if($id){$q=$d->prepare('SELECT * FROM products WHERE id=?');$q->execute([$id]);$p=$q->fetch();if(!$p)Response::json(['error'=>'Product not found'],404);Response::json($p);}
      Response::json($d->query('SELECT * FROM products ORDER BY name')->fetchAll());
    }
    Auth::allow($u,['super_admin','farm_admin','farm_staff']);
    $in=Response::input();
    if($method==='POST') {
      foreach(['name','unit','price'] as $key) if(!isset($in[$key])) Response::json(['error'=>"{$key} is required"],422);
      $q=$d->prepare('INSERT INTO products(name,category,unit,price,stock,low_stock_threshold,description) VALUES(?,?,?,?,?,?,?)');
      $q->execute([$in['name'],$in['category']??'Sayuran',$in['unit'],$in['price'],$in['stock']??0,$in['low_stock_threshold']??10,$in['description']??null]);
      Response::json(['message'=>'Product created','id'=>(int)$d->lastInsertId()],201);
    }
    if($method==='PUT' && $id) {
      $q=$d->prepare('UPDATE products SET name=?,category=?,unit=?,price=?,stock=?,low_stock_threshold=?,description=? WHERE id=?');
      $q->execute([$in['name']??null,$in['category']??'Sayuran',$in['unit']??'kg',$in['price']??0,$in['stock']??0,$in['low_stock_threshold']??10,$in['description']??null,$id]);
      Response::json(['message'=>'Product updated']);
    }
    if($method==='DELETE' && $id) { $d->prepare('DELETE FROM products WHERE id=?')->execute([$id]); Response::json(['message'=>'Product deleted']); }
    Response::json(['error'=>'Method not allowed'],405);
  }
  public static function orders(string $method, ?int $id=null): void {
    $u=self::user(); if(!in_array($u['organization'],['hotel-kencana','naraya-farm']) && $u['role']!=='super_admin') Response::json(['error'=>'Forbidden'],403);
    $d=self::db();
    if($method==='GET') { $sql='SELECT o.*,u.name AS created_by FROM orders o JOIN users u ON u.id=o.created_by'; if($id){$q=$d->prepare($sql.' WHERE o.id=? ORDER BY o.id DESC');$q->execute([$id]);$r=$q->fetch();if(!$r)Response::json(['error'=>'Order not found'],404);$items=$d->prepare('SELECT oi.*,p.name AS product_name FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?');$items->execute([$id]);$r['items']=$items->fetchAll();Response::json($r);} Response::json($d->query($sql.' ORDER BY o.id DESC')->fetchAll()); }
    if($method==='POST') {
      if($u['organization']!=='hotel-kencana' && $u['role']!=='super_admin') Response::json(['error'=>'Only hotel can create orders'],403);
      $in=Response::input(); if(empty($in['items']) || !is_array($in['items'])) Response::json(['error'=>'items array required'],422);
      $d->beginTransaction(); try {
        $code='ORD-'.date('ymd').'-'.strtoupper(bin2hex(random_bytes(2)));
        $d->prepare("INSERT INTO orders(order_code,created_by,status,total_amount,notes) VALUES(?,?,'pending',0,?)")->execute([$code,$u['id'],$in['notes']??null]);$oid=(int)$d->lastInsertId();$total=0;
        foreach($in['items'] as $item){$pid=(int)($item['product_id']??0);$qty=(float)($item['quantity']??0);if($pid<1||$qty<=0)throw new Exception('Invalid order item');$q=$d->prepare('SELECT id,name,price,stock FROM products WHERE id=?');$q->execute([$pid]);$p=$q->fetch();if(!$p)throw new Exception('Product not found');$subtotal=$qty*(float)$p['price'];$d->prepare('INSERT INTO order_items(order_id,product_id,quantity,unit_price,subtotal) VALUES(?,?,?,?,?)')->execute([$oid,$pid,$qty,$p['price'],$subtotal]);$total+=$subtotal;}
        $d->prepare('UPDATE orders SET total_amount=? WHERE id=?')->execute([$total,$oid]);$d->commit();Response::json(['message'=>'Order created','order_id'=>$oid,'order_code'=>$code,'total_amount'=>$total],201);
      }catch(Throwable $e){$d->rollBack();Response::json(['error'=>'Order failed','message'=>$e->getMessage()],422);}
    }
    if($method==='PUT' && $id){Auth::allow($u,['super_admin','farm_admin','farm_staff']);$in=Response::input();$status=$in['status']??'';$allowed=['confirmed','processing','ready_to_ship','shipped','delivered','completed','cancelled'];if(!in_array($status,$allowed,true))Response::json(['error'=>'Invalid status'],422);$d->prepare('UPDATE orders SET status=? WHERE id=?')->execute([$status,$id]);Response::json(['message'=>'Order status updated','status'=>$status]);}
    Response::json(['error'=>'Method not allowed'],405);
  }
  public static function waste(string $method, ?int $id=null): void {
    $u=self::user(); if(!in_array($u['organization'],['hotel-kencana','rumah-kompos']) && $u['role']!=='super_admin')Response::json(['error'=>'Forbidden'],403);$d=self::db();
    if($method==='GET'){Response::json($d->query('SELECT w.*,u.name AS recorded_by FROM waste_shipments w JOIN users u ON u.id=w.created_by ORDER BY w.id DESC')->fetchAll());}
    if($method==='POST'){if($u['organization']!=='hotel-kencana'&&$u['role']!=='super_admin')Response::json(['error'=>'Only hotel can record waste'],403);$in=Response::input();foreach(['waste_type','weight_kg'] as $k)if(!isset($in[$k]))Response::json(['error'=>"{$k} required"],422);$code='WST-'.date('ymd').'-'.strtoupper(bin2hex(random_bytes(2)));$d->prepare('INSERT INTO waste_shipments(shipment_code,waste_type,weight_kg,notes,created_by,status) VALUES(?,?,?,?,?,\'recorded\')')->execute([$code,$in['waste_type'],$in['weight_kg'],$in['notes']??null,$u['id']]);Response::json(['message'=>'Waste shipment recorded','shipment_code'=>$code],201);}
    if($method==='PUT'&&$id){if($u['organization']!=='rumah-kompos'&&$u['role']!=='super_admin')Response::json(['error'=>'Only compost facility can update waste'],403);$in=Response::input();$status=$in['status']??'';$allowed=['scheduled','picked_up','received','processing','processed','rejected'];if(!in_array($status,$allowed,true))Response::json(['error'=>'Invalid status'],422);$d->prepare('UPDATE waste_shipments SET status=? WHERE id=?')->execute([$status,$id]);Response::json(['message'=>'Waste status updated','status'=>$status]);}
    Response::json(['error'=>'Method not allowed'],405);
  }
  public static function compost(string $method, ?int $id=null): void {
    $u=self::user(); if($u['organization']!=='rumah-kompos'&&$u['organization']!=='naraya-farm'&&$u['role']!=='super_admin')Response::json(['error'=>'Forbidden'],403);$d=self::db();
    if($method==='GET'){Response::json($d->query('SELECT * FROM compost_batches ORDER BY id DESC')->fetchAll());}
    if($method==='POST'){if($u['organization']!=='rumah-kompos'&&$u['role']!=='super_admin')Response::json(['error'=>'Only compost facility can create batches'],403);$in=Response::input();foreach(['input_weight_kg'] as $k)if(!isset($in[$k]))Response::json(['error'=>"{$k} required"],422);$code='COMP-'.date('ymd').'-'.strtoupper(bin2hex(random_bytes(2)));$d->prepare('INSERT INTO compost_batches(batch_code,input_weight_kg,status,notes,created_by) VALUES(?,?,\'created\',?,?)')->execute([$code,$in['input_weight_kg'],$in['notes']??null,$u['id']]);Response::json(['message'=>'Compost batch created','batch_code'=>$code],201);}
    if($method==='PUT'&&$id){if($u['organization']!=='rumah-kompos'&&$u['role']!=='super_admin')Response::json(['error'=>'Only compost facility can update batch'],403);$in=Response::input();$status=$in['status']??'';$allowed=['processing','matured','ready_for_distribution','distributed'];if(!in_array($status,$allowed,true))Response::json(['error'=>'Invalid status'],422);$stmt=$d->prepare('UPDATE compost_batches SET status=?,output_weight_kg=COALESCE(?,output_weight_kg),estimated_finished_at=COALESCE(?,estimated_finished_at) WHERE id=?');$stmt->execute([$status,$in['output_weight_kg']??null,$in['estimated_finished_at']??null,$id]);Response::json(['message'=>'Batch updated','status'=>$status]);}
    Response::json(['error'=>'Method not allowed'],405);
  }
  public static function distributions(string $method): void {
    $u=self::user();if($u['organization']!=='rumah-kompos'&&$u['role']!=='super_admin')Response::json(['error'=>'Forbidden'],403);$d=self::db();if($method==='GET')Response::json($d->query('SELECT * FROM compost_distributions ORDER BY id DESC')->fetchAll());if($method==='POST'){$in=Response::input();foreach(['batch_id','quantity_kg'] as $k)if(!isset($in[$k]))Response::json(['error'=>"{$k} required"],422);$code='DST-'.date('ymd').'-'.strtoupper(bin2hex(random_bytes(2)));$d->prepare('INSERT INTO compost_distributions(distribution_code,batch_id,quantity_kg,status,notes) VALUES(?,?,?,\'sent\',?)')->execute([$code,$in['batch_id'],$in['quantity_kg'],$in['notes']??null]);$d->prepare("UPDATE compost_batches SET status='distributed' WHERE id=?")->execute([$in['batch_id']]);Response::json(['message'=>'Compost distribution created','distribution_code'=>$code],201);}Response::json(['error'=>'Method not allowed'],405);
  }
}

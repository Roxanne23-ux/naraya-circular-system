<?php
require_once __DIR__ . '/../Core/Database.php';
require_once __DIR__ . '/../Core/Response.php';
require_once __DIR__ . '/../Core/Auth.php';
class AuthController {
  public static function login(): void {
    $in=Response::input();
    if(empty($in['email']) || empty($in['password'])) Response::json(['error'=>'Email and password required'],422);
    $q=Database::connection()->prepare('SELECT id,name,email,password_hash,role,organization_id FROM users WHERE email=? LIMIT 1');
    $q->execute([$in['email']]); $u=$q->fetch();
    if(!$u || !password_verify($in['password'],$u['password_hash'])) Response::json(['error'=>'Invalid credentials'],401);
    $token=bin2hex(random_bytes(32)); $hash=hash('sha256',$token);
    Database::connection()->prepare('INSERT INTO api_tokens(user_id,token_hash,expires_at) VALUES(?,?,DATE_ADD(NOW(),INTERVAL 7 DAY))')->execute([$u['id'],$hash]);
    unset($u['password_hash'],$u['organization_id']);
    Response::json(['message'=>'Login success','token'=>$token,'token_type'=>'Bearer','expires_in'=>'7 days','user'=>$u]);
  }
  public static function me(): void { Response::json(['user'=>Auth::requireUser()]); }
  public static function logout(): void {
    $header=$_SERVER['HTTP_AUTHORIZATION']??'';
    if(preg_match('/Bearer\s+(\S+)/',$header,$m)) Database::connection()->prepare('DELETE FROM api_tokens WHERE token_hash=?')->execute([hash('sha256',$m[1])]);
    Response::json(['message'=>'Logged out']);
  }
}

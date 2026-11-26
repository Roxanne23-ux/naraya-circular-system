<?php
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Response.php';
class Auth {
  public static function user(): ?array {
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (!preg_match('/Bearer\s+(\S+)/', $header, $m)) return null;
    $stmt = Database::connection()->prepare('SELECT u.id,u.name,u.email,u.role,o.slug AS organization FROM api_tokens t JOIN users u ON u.id=t.user_id LEFT JOIN organizations o ON o.id=u.organization_id WHERE t.token_hash=? AND t.expires_at>NOW() LIMIT 1');
    $stmt->execute([hash('sha256', $m[1])]);
    return $stmt->fetch() ?: null;
  }
  public static function requireUser(): array {
    $user = self::user();
    if (!$user) Response::json(['error'=>'Unauthorized','message'=>'Login required'],401);
    return $user;
  }
  public static function allow(array $user, array $roles): void {
    if (!in_array($user['role'], $roles, true)) Response::json(['error'=>'Forbidden'],403);
  }
}

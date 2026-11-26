<?php
class Database {
  private static ?PDO $pdo = null;
  public static function connection(): PDO {
    if (self::$pdo === null) {
      $c = require __DIR__ . '/../../config/config.php';
      $d = $c['db'];
      $dsn = "mysql:host={$d['host']};port={$d['port']};dbname={$d['name']};charset=utf8mb4";
      self::$pdo = new PDO($dsn, $d['user'], $d['pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
      ]);
    }
    return self::$pdo;
  }
}

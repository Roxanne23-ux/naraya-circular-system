<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
if($_SERVER['REQUEST_METHOD']==='OPTIONS'){http_response_code(204);exit;}
require_once __DIR__.'/../app/Core/Response.php';
require_once __DIR__.'/../app/Core/Database.php';
require_once __DIR__.'/../app/Core/Auth.php';
require __DIR__.'/../routes/api.php';

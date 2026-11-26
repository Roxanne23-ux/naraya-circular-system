# Naraya Circular System — PHP REST API

Backend PHP Native + PDO + MySQL/MariaDB for the Naraya Circular System frontend.

## Quick setup
1. Start MySQL (XAMPP).
2. Import `database/schema.sql` followed by `database/seed.sql` in phpMyAdmin.
3. Run `start-backend.bat`, or from this folder run:
   ```bash
   php -S 127.0.0.1:8000 -t public public/router.php
   ```
4. Check `http://127.0.0.1:8000/api/health`.

Database: `naraya_circular`.
Demo password for all accounts: `password`.

The frontend is in the sibling `../frontend` folder and should be served using VS Code Live Server. Live Server does not execute PHP; the API server must run separately.

See `../README-PANDUAN.md` for the full Indonesian setup guide, account details, and known backend limitations.

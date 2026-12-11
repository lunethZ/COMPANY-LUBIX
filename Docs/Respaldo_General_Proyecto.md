# Respaldo integral del proyecto — LUBIX

> **Versión:** 1.0
> **Fecha:** 2026-11-27
> **Alcance:** todos los activos del proyecto (base de datos, archivos, configuración, código y documentación).
> **Documentos base:** [`Respaldo_v1_Operativo.md`](./Respaldo_v1_Operativo.md) (PostgreSQL) y [`Respaldo_v0.md`](./Respaldo_v0.md) (MinIO y configuración).
> **Documentos relacionados:** [`BC-Implantacion.md`](./BC-Implantacion.md), [`DEPLOYMENT.md`](./DEPLOYMENT.md), [`Plan_Migracion_v0.md`](./Plan_Migracion_v0.md), [`RNF-009 — Recuperación ante fallos.md`](./RNFs/RNF-009%20—%20Recuperación%20ante%20fallos.md), [`RNF-007 — Crecimiento de datos.md`](./RNFs/RNF-007%20—%20Crecimiento%20de%20datos.md).
> **Implementación de base de datos:** [`scripts/pg_backup.py`](../scripts/pg_backup.py)

---

## 1. Objetivo

Definir **qué se respalda, con qué frecuencia, dónde se guarda, cómo se cifra, cómo se restaura y cómo se verifica** en el proyecto LUBIX, de modo que un fallo de disco, un borrado accidental, una migración fallida o la pérdida de un proveedor cloud no provoquen pérdida definitiva de información.

Este documento es el **paraguas general**. El detalle operativo de PostgreSQL está en [`Respaldo_v1_Operativo.md`](./Respaldo_v1_Operativo.md) y no se duplica aquí: se referencia.

### 1.1 Principios

1. **3-2-1:** al menos 3 copias, en 2 medios distintos, con 1 copia fuera del sitio de producción.
2. **Cifrado en reposo:** todo respaldo con datos reales se cifra antes de salir del servidor.
3. **Verificable:** un respaldo no cuenta como válido hasta que se prueba una restauración (`verify`).
4. **Automatizado:** la base de datos se respalda cada 6 horas (RNF-009); el resto tiene calendario definido.
5. **Nada de secretos en Git:** `.env`, frases de paso y credenciales van a un gestor de secretos, nunca al repositorio.
6. **Retención explícita:** se borra lo vencido para no acumular datos sensibles indefinidamente.

### 1.2 Objetivos de recuperación

| Indicador | Valor | Fuente |
|---|---|---|
| RPO de base de datos | ≤ 6 horas | RNF-009 / [`BC-Implantacion.md`](./BC-Implantacion.md) §3.2 |
| RPO de archivos (MinIO) | Según frecuencia de la copia completa (máx. 7 días sugerido) | Este documento |
| RPO de código y configuración | Último commit / última copia semanal | Este documento |
| RTO de contenedores (reinicio automático) | < 60 s | RNF-009 |
| RTO de restauración de BD (prueba controlada) | 12.03 s con 16 tablas y 79 filas | [`Evidencias/Prueba_Restauracion_2026-11-19.md`](./Evidencias/Prueba_Restauracion_2026-11-19.md) |

> El RTO de una recuperación completa (BD + archivos + despliegue) depende del tamaño real de los datos y del proveedor; debe medirse en cada simulacro y anotarse en la bitácora (§13).

---

## 2. Inventario de activos

| # | Activo | Dónde vive | ¿Se puede regenerar? | Criticidad |
|---|---|---|---|---|
| 1 | Base de datos PostgreSQL (usuarios, empresas, productos, pedidos, PQRS, auditoría, `alembic_version`) | Volumen Docker `postgres_data` o PostgreSQL gestionado (Neon/Supabase) | No | **Alta** |
| 2 | Archivos e imágenes (bucket `uploads`) | Volumen Docker `minio_data` o S3/MinIO externo | No | **Alta** |
| 3 | Configuración y secretos (`.env`, `render.yaml`, variables de Render/GitHub, frase de paso GPG, `SECRET_KEY`, credenciales SMTP/Brevo/Resend) | Fuera del repositorio | No | **Alta** |
| 4 | Código fuente (backend, frontend, mobile) | Repositorio Git + remoto GitHub | Parcial (el remoto es la copia) | Media |
| 5 | Migraciones Alembic y esquema | Repositorio Git | Sí | Alta (va con la BD) |
| 6 | Documentación, HUs, RFs, RNFs y evidencias | Repositorio Git | Sí | Media |
| 7 | Artefactos de despliegue (imágenes GHCR, build de Render) | GHCR / Render | Sí (desde el código) | Baja |
| 8 | Certificados TLS (Caddy) | Volumen de Caddy o proveedor | Sí (se reemiten) | Baja |

**No se respaldan** (son regenerables y solo inflan la copia): `node_modules/`, `backend/.venv/`, `frontend/dist/`, `mobile/.expo/`, `__pycache__/`, cachés de test y la propia carpeta `backups/`.

---

## 3. Estrategia por componente

### 3.1 Base de datos PostgreSQL — cubierta por script

Herramienta: [`scripts/pg_backup.py`](../scripts/pg_backup.py).

| Comando | Acción |
|---|---|
| `backup` | `pg_dump -Fc`, cifrado GPG AES-256, checksum SHA-256, manifiesto con conteos por tabla y revisión Alembic, retención. |
| `restore` | Descifra, valida y restaura en contenedor, servicio Compose o DSN externo. |
| `verify` | Levanta un PostgreSQL 16 desechable, restaura y compara checksum, tablas, filas y `alembic_version`. |
| `decrypt` / `list` | Descifrado manual controlado y listado de respaldos. |

Salidas por ejecución:

```text
backups/db/lubix_db_YYYYmmddTHHMMSSZ.dump.gpg
backups/db/lubix_db_YYYYmmddTHHMMSSZ.dump.gpg.sha256
backups/db/lubix_db_YYYYmmddTHHMMSSZ.manifest.json
backups/reports/restore-test_YYYYmmddTHHMMSSZ.{json,md}
```

Procedimiento completo, requisitos de GPG, frase de paso y automatización: [`Respaldo_v1_Operativo.md`](./Respaldo_v1_Operativo.md) §3–§7.

### 3.2 Archivos MinIO / S3

Los archivos del bucket `uploads` (imágenes de productos, comprobantes y adjuntos) **no** los cubre `pg_backup.py`. Se copian con el cliente `mc`:

```bash
# Configurar el alias una sola vez
mc alias set lubix http://localhost:9100 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"

# Copia incremental (solo cambios) del bucket
mc mirror --overwrite --preserve lubix/uploads ./backups/minio/uploads/

# Copia completa empaquetada y cifrada para almacenamiento externo
tar -czf - ./backups/minio | gpg --symmetric --cipher-algo AES256 -o backups/minio_$(date +%Y%m%d).tar.gz.gpg
```

En producción con S3/MinIO externo, apunta el alias al endpoint real (`MINIO_ENDPOINT`) y usa `mc mirror` contra el bucket configurado en `MINIO_BUCKET`.

> **Consistencia BD ↔ archivos:** las referencias a archivos viven en PostgreSQL. Restaura ambos del **mismo corte** (misma fecha) para evitar imágenes huérfanas o enlaces roscos.

### 3.3 Configuración y secretos

Incluye `.env` (raíz y variantes por entorno), `render.yaml`, `docker-compose.yml`, `docker-compose.prod.yml`, `Caddyfile` si existe, y la lista de variables de Render/GitHub (nombres, no necesariamente valores).

```bash
mkdir -p backups/config
tar -czf - .env .env.example render.yaml docker-compose.yml docker-compose.prod.yml \
  | gpg --symmetric --cipher-algo AES256 -o backups/config/config_$(date +%Y%m%d).tar.gz.gpg
```

Reglas:

- El paquete **siempre** va cifrado: contiene contraseñas y claves.
- La frase de paso se guarda en un gestor de secretos, **nunca** junto al respaldo.
- Los valores reales de producción se mantienen en Render/GitHub Secrets; el respaldo de configuración es la fuente de verdad para reconstruir el entorno.
- Rota credenciales (`SECRET_KEY`, contraseñas de BD/MinIO, claves de correo) tras cualquier incidente o fuga.

### 3.4 Código fuente y artefactos

El repositorio Git con remoto en GitHub es la copia primaria. Para una copia autocontenida (incluye todas las ramas y tags, sin depender de GitHub):

```bash
mkdir -p backups/code
git bundle create backups/code/lubix-$(date +%Y%m%d).bundle --all
git bundle verify backups/code/lubix-$(date +%Y%m%d).bundle
```

Restauración de esa copia:

```bash
git clone lubix-YYYYMMDD.bundle lubix-restaurado
```

Las imágenes de GHCR y los builds de Render se reconstruyen desde el código; no se archivan salvo que se requiera reproducir una versión exacta.

### 3.5 Documentación y evidencias

`Docs/` se versiona en Git, por lo que queda cubierto por §3.4. Los reportes de restauración (`backups/reports/`) y las evidencias de simulacros se archivan además en `Docs/Evidencias/` para que no dependan de la máquina que los generó.

---

## 4. Matriz de frecuencia, retención y destino

| Componente | Frecuencia | Retención | Cifrado | Destino primario | Copia externa | Responsable |
|---|---|---|---|---|---|---|
| Base de datos | Cada 6 h (RNF-009) | 30 días (configurable con `--retention-days`) | GPG AES-256 | `backups/db/` | `rclone` a almacenamiento remoto | @lunethZ |
| Base de datos (previa a migración/deploy) | Puntual | Hasta validar el cambio | GPG AES-256 | `backups/db/` | Sí | @lunethZ |
| Archivos MinIO/S3 | Semanal (completa) + incremental diario si el volumen lo permite | 4 semanas | GPG/TLS del proveedor | `backups/minio/` | `rclone` / réplica del proveedor | @lunethZ |
| Configuración y secretos | En cada cambio de variables o deploy | Últimas 5 versiones | GPG AES-256 | `backups/config/` | Gestor de secretos + copia cifrada | @nacoooobit |
| Código (Git bundle) | Semanal y antes de cada release | 8 semanas | — (opcional) | `backups/code/` | GitHub + copia externa | Equipo LUBIX |
| Documentación y evidencias | Con cada release | Permanente en Git | — | Repositorio | GitHub | Equipo LUBIX |

> Ajusta retención y frecuencia al crecimiento real (RNF-007). La retención de 30 días coincide con [`BC-Implantacion.md`](./BC-Implantacion.md) §3.2.

---

## 5. Estructura de directorios

```text
backups/                          # fuera de Git (.gitignore)
├── db/                           # PostgreSQL (script pg_backup.py)
│   ├── lubix_db_<fecha>.dump.gpg
│   ├── lubix_db_<fecha>.dump.gpg.sha256
│   └── lubix_db_<fecha>.manifest.json
├── minio/                        # espejo del bucket uploads
│   └── uploads/
├── config/                       # .env, compose, render.yaml cifrados
│   └── config_<fecha>.tar.gz.gpg
├── code/                         # git bundle
│   └── lubix-<fecha>.bundle
└── reports/                      # resultados de verify
    ├── restore-test_<fecha>.json
    └── restore-test_<fecha>.md
```

`backups/` está excluido en [`.gitignore`](../.gitignore) y **nunca** debe versionarse.

---

## 6. Procedimientos

### 6.1 Respaldo de base de datos

```bash
# Linux/macOS
export BACKUP_PASSPHRASE_FILE=/etc/lubix/backup.passphrase
python3 scripts/pg_backup.py backup --retention-days 30
```

```powershell
# Windows PowerShell
$env:BACKUP_PASSPHRASE_FILE = 'C:\ProgramData\Lubix\backup.passphrase'
backend\.venv\Scripts\python.exe scripts\pg_backup.py backup --retention-days 30
```

Para un PostgreSQL gestionado (Neon/Supabase/Render):

```bash
python3 scripts/pg_backup.py backup --source-dsn "$DATABASE_URL_UNPOOLED" --retention-days 30
```

Detalle y solución de problemas: [`Respaldo_v1_Operativo.md`](./Respaldo_v1_Operativo.md) §5 y §8.

### 6.2 Respaldo de archivos MinIO

```bash
mc alias set lubix "$MINIO_ENDPOINT" "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
mc mirror --overwrite --preserve lubix/"$MINIO_BUCKET" ./backups/minio/"$MINIO_BUCKET"/
```

### 6.3 Respaldo de configuración

```bash
mkdir -p backups/config
tar -czf - .env render.yaml docker-compose.yml docker-compose.prod.yml \
  | gpg --symmetric --cipher-algo AES256 -o backups/config/config_$(date +%Y%m%d).tar.gz.gpg
```

### 6.4 Copia completa del proyecto (snapshot)

Para una copia íntegra del árbol de trabajo (sin dependencias ni cachés), útil antes de un cambio mayor:

```bash
tar --exclude='./backups' \
    --exclude='./node_modules' \
    --exclude='./frontend/node_modules' \
    --exclude='./mobile/node_modules' \
    --exclude='./backend/.venv' \
    --exclude='./frontend/dist' \
    --exclude='./mobile/.expo' \
    --exclude='__pycache__' \
    -czf - . \
  | gpg --symmetric --cipher-algo AES256 -o /ruta/externa/lubix_proyecto_$(date +%Y%m%d).tar.gz.gpg
```

Este snapshot **no reemplaza** el respaldo de base de datos: incluye el código y la configuración, pero no los volúmenes de Docker.

### 6.5 Copia externa (regla 1)

```bash
rclone copy backups/ remoto:lubix-backups --include "*.gpg" --include "*.json" --include "*.sha256" --include "*.bundle"
```

La frase de paso viaja por un canal **separado** (gestor de secretos), nunca en el mismo directorio ni en el mismo correo.

---

## 7. Automatización

| Tarea | Herramienta | Calendario |
|---|---|---|
| BD cifrada + retención | `pg_backup.py backup` | Cada 6 h |
| Archivos MinIO | `mc mirror` | Diario incremental / semanal completa |
| Configuración | `tar` + `gpg` | En cada cambio de variables o deploy |
| Código | `git bundle` | Semanal |
| Prueba de restauración | `pg_backup.py verify` | Semanal o antes de cada release |
| Copia externa | `rclone` | Tras cada respaldo de BD |

Ejemplo Linux (cron):

```cron
# /etc/cron.d/lubix-backup
SHELL=/bin/sh
0 */6 * * * lubix cd /opt/lubix && BACKUP_PASSPHRASE_FILE=/etc/lubix/backup.passphrase /usr/bin/python3 scripts/pg_backup.py backup --retention-days 30 >> /var/log/lubix-backup.log 2>&1
```

Windows: usa el Programador de tareas con la misma instrucción de PowerShell documentada en [`Respaldo_v1_Operativo.md`](./Respaldo_v1_Operativo.md) §5.3.

**Alerta mínima:** si el respaldo no se ejecuta o termina con código distinto de `0`, debe generarse una alerta (correo/Slack) y registrarse en la bitácora. Está pendiente como mejora (§14).

---

## 8. Restauración y recuperación ante desastres

### 8.1 Orden recomendado

1. **Infraestructura:** aprovisionar servidor o servicios (Docker Compose + Caddy, o Render + Neon + S3).
2. **Código:** clonar el repositorio o restaurar el `git bundle`.
3. **Configuración:** descifrar el paquete de configuración y recrear `.env`/variables de Render.
4. **Base de datos:** restaurar el `.dump.gpg` con `pg_backup.py restore`.
5. **Archivos:** restaurar el bucket desde `backups/minio/` o desde la copia externa.
6. **Migraciones:** verificar `alembic current` contra la revisión del manifiesto; no ejecutar `alembic downgrade` sin respaldo previo.
7. **Validación funcional:** health checks, login, catálogo, pedidos y carga de imágenes.

### 8.2 Restauración de base de datos

```bash
# Respaldo del estado actual antes de reemplazar (obligatorio)
python3 scripts/pg_backup.py backup

# Restauración con limpieza y validación contra el manifiesto
python3 scripts/pg_backup.py restore \
  --file backups/db/lubix_db_YYYYmmddTHHMMSSZ.dump.gpg \
  --target-service postgres \
  --replace --validate --yes
```

Para contenedor existente, DSN externo y validación detallada: [`Respaldo_v1_Operativo.md`](./Respaldo_v1_Operativo.md) §6.

### 8.3 Restauración de archivos

```bash
mc mirror --overwrite ./backups/minio/uploads lubix/uploads
```

Si la copia está cifrada en un `tar.gz.gpg`:

```bash
gpg --decrypt backups/minio_YYYYMMDD.tar.gz.gpg | tar -xzf - -C ./backups/minio/
```

### 8.4 Validación posterior (checklist)

- [ ] `GET /health` responde 200.
- [ ] `GET /health/database` responde 200 y `database: ok`.
- [ ] Login con un usuario existente y navegación básica.
- [ ] Catálogo y dashboard muestran datos.
- [ ] `docker compose exec backend alembic current` coincide con la revisión del manifiesto.
- [ ] Imágenes de MinIO se visualizan en la aplicación.
- [ ] Reporte de `verify` archivado con fecha y responsable.

---

## 9. Pruebas de restauración y evidencias

La prueba válida es `pg_backup.py verify`: restaura en un PostgreSQL desechable y compara checksum, tablas, filas y revisión Alembic **sin tocar la base de origen**.

```bash
sha256sum -c lubix_db_YYYYmmddTHHMMSSZ.dump.gpg.sha256
export BACKUP_PASSPHRASE_FILE=/ruta/segura/backup.passphrase
python3 scripts/pg_backup.py verify --file lubix_db_YYYYmmddTHHMMSSZ.dump.gpg
```

Evidencias existentes:

| Fecha | Evidencia | Resultado |
|---|---|---|
| 2026-11-19 | [`Evidencias/Prueba_Restauracion_2026-11-19.md`](./Evidencias/Prueba_Restauracion_2026-11-19.md) | PASS — 19/19 validaciones, 16 tablas, 79 filas |
| 2026-11-24 | [`Evidencias/simulacro-2026-11-24/restore-test_20261125T032935Z.md`](./Evidencias/simulacro-2026-11-24/restore-test_20261125T032935Z.md) | PASS — simulacro de instalación y restauración |
| 2026-11-24 | [`Evidencias/Simulacro_Instalacion_2026-11-24.md`](./Evidencias/Simulacro_Instalacion_2026-11-24.md) | Instalación desde cero + restauración cifrada |

**Criterio de aceptación:** la prueba es válida solo si pasan los 5 controles de `verify` y el reporte queda archivado con fecha, responsable y nombre del respaldo. Repetir en una máquina distinta es la acción de cierre pendiente registrada en [`BC-Implantacion.md`](./BC-Implantacion.md) §3.4.

---

## 10. Seguridad

- `backups/` está en `.gitignore`: los respaldos **nunca** se versionan.
- Cifrado simétrico GPG AES-256; la frase de paso se guarda en un gestor de secretos y **no** junto a los respaldos.
- El manifiesto no contiene contraseñas; los DSN se registran con la contraseña enmascarada.
- La frase de paso no se escribe en logs ni en el manifiesto.
- Permisos `600` para archivos de respaldo y `700` para el directorio de la frase de paso donde el sistema lo permita.
- Guarda la copia externa cifrada y la frase por canales separados.
- Rota la frase de paso y las credenciales de PostgreSQL/MinIO tras un incidente.
- Verifica el checksum antes de restaurar cualquier archivo recibido.
- Para requisitos de cumplimiento que exijan clave asimétrica, migrar a `age` o GPG con clave pública (v2).

---

## 11. Roles y responsabilidades

| Rol | Responsabilidad |
|---|---|
| @lunethZ | Base de datos, MinIO/Neon, ejecución de respaldos y pruebas de restauración, rollback de datos. |
| @nacoooobit | Configuración, secretos y variables de Render/GitHub; rotación de credenciales y accesos. |
| Equipo LUBIX | Código, documentación, releases y verificación de que CI y Quality Gate estén en verde. |

Cada integrante debe ejecutar al menos una vez `pg_backup.py verify` sobre un respaldo de ejemplo antes de asumir guardias (práctica definida en [`BC-Implantacion.md`](./BC-Implantacion.md) §5).

---

## 12. Qué hacer ante incidentes

| Escenario | Acción inmediata | Recuperación |
|---|---|---|
| Borrado accidental de datos | Detener escrituras (backend) | Restaurar el respaldo más reciente con `restore --replace` y validar con `verify`. |
| Migración Alembic fallida | Detener el deploy, no ejecutar `downgrade` a ciegas | Restaurar respaldo previo verificado; corregir migración en rama y redesplegar. |
| Disco del servidor perdido | Aprovisionar nuevo host/entorno | Código + configuración + BD + MinIO desde copia externa (§8.1). |
| Pérdida del proveedor cloud | Activar entorno alterno (Compose/Caddy o Render) | Restaurar copia externa y reapuntar dominio. |
| Respaldo corrupto | Verificar `.sha256`; descartar esa copia | Usar la copia anterior válida y regenerar un respaldo nuevo. |
| Fuga de frase de paso | Rotar frase y credenciales | Los respaldos nuevos usan la nueva; los antiguos conservan la anterior hasta su retención. |

---

## 13. Bitácora de respaldos (plantilla)

| Fecha/hora | Componente | Archivo | Tamaño | Checksum | Destino externo | `verify` | Responsable | Observaciones |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

Se recomienda mantener esta tabla o un archivo de log (`/var/log/lubix-backup.log`) con al menos: fecha, comando, código de salida y nombre del archivo generado.

---

## 14. Pendientes y mejoras

- [ ] Envío automático al almacenamiento externo y borrado local tras confirmar la copia.
- [ ] Alerta si el respaldo falla o no se ejecuta (RNF-009).
- [ ] `verify` programado semanalmente con reporte adjunto al tablero de operación.
- [ ] Respaldo de MinIO con el mismo esquema de cifrado y verificación que la BD.
- [ ] Repetir `verify` en una máquina distinta y archivar el nuevo reporte.
- [ ] Cifrado asimétrico (`age` o GPG con clave pública) para no compartir la frase.
- [ ] Documentar y medir el RTO de una recuperación completa con datos reales.

---

## 15. Referencias

| Documento | Contenido |
|---|---|
| [`Respaldo_v1_Operativo.md`](./Respaldo_v1_Operativo.md) | Procedimiento operativo de PostgreSQL, cifrado y `verify`. |
| [`Respaldo_v0.md`](./Respaldo_v0.md) | Plan original y procedimiento manual de MinIO y configuración. |
| [`BC-Implantacion.md`](./BC-Implantacion.md) §3 | Respaldos y recuperación ante desastres (DR). |
| [`DEPLOYMENT.md`](./DEPLOYMENT.md) | Despliegue en Render + Neon/Supabase. |
| [`Estrategia_Hosting_y_Dominio.md`](./Estrategia_Hosting_y_Dominio.md) | Arquitectura de hosting, Caddy y volúmenes persistentes. |
| [`../scripts/pg_backup.py`](../scripts/pg_backup.py) | Implementación del respaldo de base de datos. |
| [`../scripts/README.md`](../scripts/README.md) | Uso rápido del script. |
| [`RNF-009 — Recuperación ante fallos.md`](./RNFs/RNF-009%20—%20Recuperación%20ante%20fallos.md) | Requisito de frecuencia de respaldo y recuperación. |
| [`RNF-007 — Crecimiento de datos.md`](./RNFs/RNF-007%20—%20Crecimiento%20de%20datos.md) | Crecimiento y retención de datos. |

---

*Documento general del plan de respaldo — revisar en cada release y tras cada simulacro de recuperación.*

# Kisora — Guía paso a paso para el dueño (01-12-2026)

Todo lo que debes hacer tú, en orden. Lo que hace Claude en código no aparece acá.

**Formato:** cada comando va en su propio bloque. Copia un bloque, pégalo, mira el resultado, sigue con el siguiente. Los textos `<ENTRE_SIGNOS>` los reemplazas tú antes de pegar.

---

## Semana 1 — Respaldo y cifrado (bloquean todo lo demás)

### Paso 1: Probar restaurar.py contra un respaldo real

**Dónde:** VM (SSH)

Conectar a la VM:

```bash
ssh -i ssh-key-sigev.key ubuntu@<IP_VM>
```

Ver que haya al menos un respaldo reciente:

```bash
ls -lt /opt/kisora/.respaldos/ | head -5
```

Ir a la carpeta de Kisora:

```bash
cd /opt/kisora
```

Simulación (no toca nada, solo dice qué haría):

```bash
sudo python3 -m utilidades.restaurar --simular
```

Si la simulación pasa sin error, restaurar de verdad (detiene kisora, restaura la base, arranca kisora):

```bash
sudo python3 -m utilidades.restaurar
```

Verificar que el sistema sigue funcionando (debe dar 200 o 302):

```bash
curl -s -o /dev/null -w "%{http_code}" https://clientes.kisora.cl
```

**Si falla**, leer el error. Los más comunes:

- «No hay respaldos»: el timer no corre. Revisar:

```bash
sudo systemctl status kisora-respaldo.timer
```

- «oci-cli no configurado»: falta instalar/configurar oci-cli (ver DESPLIEGUE.md § Respaldo nocturno).
- «integrity_check falló»: la base está corrupta. Restaurar desde otro zip:

```bash
sudo python3 -m utilidades.restaurar --zip /ruta/al.zip
```

### Paso 2: Activar cifrado del respaldo

**Dónde:** VM (SSH)

Generar una clave fuerte (32 caracteres):

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(32))"
```

**COPIAR ESA CLAVE AL GESTOR DE CONTRASEÑAS (Bitwarden).** Sin ella, los respaldos cifrados no se pueden abrir. NUNCA.

Apagar el historial del shell (para que la clave no quede guardada):

```bash
set +o history
```

Guardar la clave en la configuración del respaldo (reemplazar `<PEGAR_CLAVE_AQUI>`):

```bash
sudo bash -c 'echo "KISORA_CLAVE_RESPALDO=<PEGAR_CLAVE_AQUI>" >> /etc/kisora/respaldo.env'
```

Volver a encender el historial:

```bash
set -o history
```

Verificar que quedó bien:

```bash
sudo grep KISORA_CLAVE_RESPALDO /etc/kisora/respaldo.env
```

Forzar un respaldo ahora para probar el cifrado:

```bash
sudo systemctl start kisora-respaldo.service
```

Ver el resultado (debe decir «cifrado», no «sin cifrar»):

```bash
journalctl -u kisora-respaldo -n 20 --no-pager
```

Probar que el zip cifrado se abre. Primero crear carpeta de prueba:

```bash
cd ~ && rm -rf prueba_cifrado && mkdir prueba_cifrado
```

Extraer (si pide clave, escribir la misma de arriba):

```bash
python3 -m zipfile -e $(ls -t /opt/kisora/.respaldos/*diario*.zip | head -1) prueba_cifrado
```

Ver que haya archivos:

```bash
ls prueba_cifrado/
```

Limpiar:

```bash
rm -rf ~/prueba_cifrado
```

### Paso 3: Configurar Backblaze B2 y rclone

**Dónde:** Navegador (backblaze.com) + VM (SSH)

**En el navegador:**

1. Ir a [backblaze.com](https://backblaze.com) → iniciar sesión.
2. Buckets → Create a Bucket:
   - Nombre: `kisora-externo-principal`
   - **Private**, Default Encryption **off** (ya viene cifrado), Object Lock **off**
   - Lifecycle: «Keep only the last version»
3. App Keys → Add a New Application Key:
   - Acotada al bucket `kisora-externo-principal`
   - Permisos: Read and Write
   - **Anotar `keyID` y `applicationKey`** (se muestran una sola vez) → al gestor de contraseñas.

**En la VM:**

Instalar rclone (si no está):

```bash
sudo apt install -y rclone
```

Apagar historial:

```bash
set +o history
```

Crear la configuración de rclone (reemplazar `<keyID>` y `<applicationKey>`):

```bash
sudo tee /etc/kisora/rclone.conf > /dev/null <<EOF
[b2]
type = b2
account = <keyID>
key = <applicationKey>
EOF
```

Encender historial:

```bash
set -o history
```

Permisos del archivo:

```bash
sudo chmod 600 /etc/kisora/rclone.conf
```

```bash
sudo chown kisora:kisora /etc/kisora/rclone.conf
```

Agregar el destino B2 al respaldo:

```bash
sudo bash -c 'echo "KISORA_RCLONE_DESTINO=b2:kisora-externo-principal" >> /etc/kisora/respaldo.env'
```

Probar:

```bash
sudo systemctl start kisora-respaldo.service
```

Ver resultado (debe decir «subido a B2:»):

```bash
journalctl -u kisora-respaldo -n 20 --no-pager
```

Verificar que llegó:

```bash
sudo -u kisora rclone --config /etc/kisora/rclone.conf ls b2:kisora-externo-principal/respaldos
```

---

## Semana 1–2 — Correo corporativo

### Paso 4: Configurar contacto@kisora.cl en Zoho Mail

**Dónde:** Navegador (Zoho, Cloudflare). Sin comandos de copiar, salvo la verificación final.

**En Zoho (mail.zoho.com):**

1. Si no tienes cuenta Zoho Mail: ir a [zoho.com/mail](https://zoho.com/mail) → Plan gratuito → registrar con `kisora.contacto@zohomail.com` (la que ya tienes).
2. Configuración → Dominios → Add Domain → `kisora.cl`.
3. Zoho da registros DNS para verificar el dominio:
   - Un registro TXT o CNAME de verificación
   - Registros MX (mx.zoho.com, mx2.zoho.com, mx3.zoho.com)
   - Registro SPF (TXT: `v=spf1 include:zoho.com ~all`)
   - DKIM (TXT con selector `zmail._domainkey`)

**En Cloudflare (dash.cloudflare.com):**

1. Dominio `kisora.cl` → DNS → Records.
2. Agregar cada registro que Zoho pidió:
   - **MX** `kisora.cl` → `mx.zoho.com` prioridad 10
   - **MX** `kisora.cl` → `mx2.zoho.com` prioridad 20
   - **MX** `kisora.cl` → `mx3.zoho.com` prioridad 50
   - **TXT** `kisora.cl` → `v=spf1 include:zoho.com ~all`
   - **TXT** `zmail._domainkey.kisora.cl` → (valor que da Zoho)
   - **TXT** o **CNAME** de verificación (lo que pida Zoho)
   - **IMPORTANTE:** todos con nube **gris** (DNS only), no naranja.
3. Esperar propagación (minutos a horas). Verificar:

```bash
nslookup -type=MX kisora.cl
```

**De vuelta en Zoho:**

4. Verificar dominio (botón en la misma pantalla).
5. Crear buzón `contacto@kisora.cl`.
6. Opcional: crear `soporte@kisora.cl` como alias.

### Paso 5: Contraseña de aplicación y SMTP en la VM

**En Zoho:**

1. Ir a [accounts.zoho.com](https://accounts.zoho.com) → Seguridad → Contraseñas de aplicación.
2. Generar una nueva con nombre `kisora`.
3. **Copiar al gestor de contraseñas.** No va a ningún documento ni al repo.

**En la VM (SSH):**

Apagar historial:

```bash
set +o history
```

Crear el archivo SMTP (reemplazar `<CLAVE>` con la contraseña de aplicación):

```bash
sudo python3 -c '
import json
cfg = {"servidor": "smtp.zoho.com", "puerto": 587,
       "usuario": "contacto@kisora.cl", "clave": "<CLAVE>",
       "remitente": "Kisora <contacto@kisora.cl>",
       "firma": "Eduardo Gatica Guzmán", "soporte": "contacto@kisora.cl",
       "url_base": "https://clientes.kisora.cl"}
json.dump(cfg, open("/etc/kisora/smtp.json", "w", encoding="utf-8"), ensure_ascii=False, indent=2)
'
```

Encender historial:

```bash
set -o history
```

Permisos:

```bash
sudo chown root:kisora /etc/kisora/smtp.json
```

```bash
sudo chmod 640 /etc/kisora/smtp.json
```

Ir a la carpeta de Kisora:

```bash
cd /opt/kisora
```

Probar envío (debe imprimir `True` y llegar al buzón):

```bash
sudo python3 -c "from app import correo; print(correo.enviar_a('contacto@kisora.cl','Prueba SMTP','Hola desde Kisora'))"
```

Reiniciar el servicio de alta:

```bash
sudo systemctl restart kisora-alta
```

### Paso 5b: Instalar WordCraft web y PDFCraft web

**Dónde:** VM (SSH). Mismo patrón que CADCraft: zip de la Release + archivo de sumas SHA256.

Sin estos archivos, el editor de documentos y el visor de PDF responden «no instalado». No se versionan en el repo (están en `.gitignore`). CADCraft (planos DWG) ya tiene su guía en `docs/DESPLIEGUE.md` § 1b-2.

**WordCraft** (editor de documentos, permiso `documentos_editar`):

Bajar de la Release de WordCraft en GitHub (mismo repo que CADCraft: github.com/storytold) `wordcraft-web-<ver>.zip` y `SHA256SUMS.txt`.

Subir zip y sumas a la VM (desde Cloud Shell o tu máquina):

```bash
scp $SSHO wordcraft-web-<ver>.zip SHA256SUMS.txt ubuntu@$IP:~
```

En la VM, ir a Kisora:

```bash
cd /opt/kisora
```

Instalar (verifica SHA256; debe imprimir «Instalado en /opt/kisora/herramientas/wordcraft-web»):

```bash
sudo -u kisora python3 -m utilidades.instalar_wordcraft_web ~/wordcraft-web-<ver>.zip ~/SHA256SUMS.txt
```

Limpiar:

```bash
rm -f ~/wordcraft-web-<ver>.zip ~/SHA256SUMS.txt
```

**PDFCraft** (visor de PDF): mismo procedimiento, otro zip.

Subir:

```bash
scp $SSHO pdfcraft-web-<ver>.zip SHA256SUMS.txt ubuntu@$IP:~
```

En la VM:

```bash
cd /opt/kisora
```

Instalar (debe imprimir «Instalado en /opt/kisora/herramientas/pdfcraft-web»):

```bash
sudo -u kisora python3 -m utilidades.instalar_pdfcraft_web ~/pdfcraft-web-<ver>.zip ~/SHA256SUMS.txt
```

Limpiar:

```bash
rm -f ~/pdfcraft-web-<ver>.zip ~/SHA256SUMS.txt
```

---

## Semana 2 — Pruebas en dispositivo real

### Paso 6: Probar en celular real

**Dónde:** Tu teléfono Android + un iPhone prestado (o BrowserStack). Sin comandos.

**Android:**

1. Chrome → `https://clientes.kisora.cl`
2. Flujo completo: login → crear obra → OC → aprobar → despacho → recepción → pago.
3. Probar con cargo Administración y con cargo Chofer (ver «Mis viajes»).
4. PWA: menú ⋮ → «Agregar a pantalla de inicio» → abrir desde el ícono.
5. Sin conexión: modo avión → debe mostrar aviso claro.

**iPhone/Safari (WebKit):**

1. Mismo flujo en Safari.
2. PWA: Compartir → «Agregar a inicio».
3. Bugs de WebKit conocidos: `docs/GUIAS.md` parte 9.

**Anotar todo lo que falle** y pasárselo a Claude. Especialmente:

- Botones que no se alcanzan a tocar (zona inferior)
- Texto cortado o ilegible
- Formularios donde el teclado tapa el campo
- Cosas que no cargan

### Paso 7: Probar en la VM (A1 real)

**Dónde:** VM (SSH) + navegador

Conectar:

```bash
ssh -i ssh-key-sigev.key ubuntu@<IP_VM>
```

Memoria:

```bash
free -m
```

Disco:

```bash
df -h /
```

Carga:

```bash
uptime
```

Servicios activos:

```bash
sudo systemctl is-active kisora caddy
```

Probar con base limpia (sin demo): en el navegador verificar que login funciona, bienvenida aparece, crear empresa nueva.

Probar con datos de demo. Ir a Kisora:

```bash
cd /opt/kisora
```

Cargar demo:

```bash
sudo python3 -m utilidades.demo
```

Ahora probar login con los 4 cargos semilla en el navegador.

Verificar respaldo nocturno reciente:

```bash
ls -lt /opt/kisora/.respaldos/ | head -3
```

Verificar monitoreo:

```bash
sudo systemctl is-active kisora-verificar.timer
```

---

## Semana 2–3 — Demo y preparación comercial

### Paso 8: Preparar la demo neutra

Lo que necesitas tener listo para la primera reunión con una constructora:

1. **Demo cargada en la VM** con `utilidades/demo.py` — datos genéricos, no de ninguna empresa real.
2. **Presentación de 10 minutos** (problema → solución → demo → precio):
   - «¿Manejas las OC en Excel y WhatsApp? ¿El chofer llama para preguntar direcciones?»
   - Mostrar: login → crear obra → OC → aprobación → despacho → recepción → pago
   - Carta Gantt con import de MS Project
   - Planos con visor
   - En el teléfono del cliente si se puede
   - **No mostrar lo que no funciona**
3. **Respuestas preparadas:**
   - «¿Y si se cae?» → Respaldo nocturno cifrado, copia en B2, monitoreo automático
   - «¿Dónde están mis datos?» → Servidor en Chile (Oracle Santiago), cifrado, respaldo diario
   - «¿Puedo exportar?» → Sí, Excel en bodega, catálogo, proveedores, personal, pagos y logística
   - «¿Cuánto cuesta?» → Beta gratis 90 días, después desde $49.000/mes sin cobro por usuario

### Paso 9: Inicio de actividades en el SII

**IMPORTANTE:** Sin esto, ni Flow.cl ni Transbank te aceptan. Hacerlo ANTES de que el primer cliente pida pagar.

**Dónde:** [sii.cl](https://www.sii.cl) + presencialmente si es necesario

1. sii.cl → Mi SII → Inicio de actividades.
2. Actividad económica: 620200 (Consultoría informática) o 631100 (Procesamiento de datos, hosting).
3. Si ya tienes inicio de actividades con otra actividad, agregar la nueva.
4. Necesitas: cédula de identidad, domicilio comercial (puede ser tu casa), correo.
5. Trámite gratuito, en línea con Clave Única.

**No implementar Flow.cl todavía.** Solo tener el inicio de actividades listo. La pasarela se implementa cuando un cliente real pida pagar (mes 3–4 de beta).

---

## Semana 3–4 — Primera constructora

### Paso 10: Conseguir la primera demo

**A quién:** Entidades Patrocinantes MINVU (80–120 en Chile). Constructoras que ejecutan vivienda social con subsidio. Kisora tiene las plantillas de DS 49/19/10/27/75/MOP que nadie más tiene.

**Cómo encontrarlas:**

1. MINVU publica el listado de EPs → buscar «entidades patrocinantes MINVU listado».
2. LinkedIn: buscar «jefe de obras» o «administrador de obras» en constructoras de tu ciudad.
3. Contactar por correo desde `contacto@kisora.cl`.

**Correo tipo** (copiar y pegar en el correo):

```
Asunto: Software de gestión de obras con plantillas DS 49 — demo gratuita

Estimado/a [nombre],

Soy Eduardo Gatica, desarrollador de Kisora, un software de gestión de obras
diseñado para constructoras chilenas.

Kisora trae las plantillas de los decretos MINVU (DS 49, 19, 10, 27, 75) ya
integradas, y maneja compras, bodega, logística y pagos desde el celular.

¿Le interesaría ver una demo de 10 minutos? Es sin costo ni compromiso.

Saludos,
Eduardo Gatica Guzmán
contacto@kisora.cl
```

### Paso 11: Después de la demo

1. Enviar correo con resumen + link a la demo + precio.
2. Ofrecer beta de 90 días.
3. Si acepta: crear instancia del cliente en menos de 24 horas.
4. Seguimiento a la semana.
5. **Cobro manual:** transferencia bancaria + boleta manual (hasta que se implemente Flow.cl).

---

## Resumen de orden de prioridad

| # | Qué | Dónde | Bloquea |
|---|---|---|---|
| 1 | Probar restaurar.py | VM | Todo (si no hay respaldo probado, no hay producto) |
| 2 | Cifrar respaldo (KISORA_CLAVE_RESPALDO) | VM | B2, seguridad del dato |
| 3 | Configurar B2 con rclone | Navegador + VM | Copia fuera de Oracle |
| 4 | Correo contacto@kisora.cl | Zoho + Cloudflare + VM | Comunicación profesional, alta automática |
| 5 | Probar en celular real | Tu teléfono | Venta (no puedes vender sin probar) |
| 6 | Probar en la VM | VM + navegador | Demo |
| 7 | Demo neutra + presentación | Local | Primera reunión |
| 8 | Inicio de actividades SII | sii.cl | Flow.cl (futuro) |
| 9 | Buscar primera constructora | Correo + LinkedIn | Revenue |
| 10 | Flow.cl | VM + código | Solo cuando un cliente pida pagar |

---

## Prompts para Claude (en otra sesión de trabajo)

Cada prompt va en su propio bloque. Copiar uno, pegarlo en una sesión de Claude.

### Prompt 1 — Ordenar carpetas (Prompt 14, pendiente)

```
Lee docs/PROMPTS_LISTOS.md, busca el Prompt 14 (ordenar carpetas) y ejecútalo
completo. Es el único prompt pendiente de la lista.
```

### Prompt 2 — Minificar CSS/JS + preload

```
Minifica kisora.css y kisora.js para producción. Agrega <link rel="preload">
para Inter (la fuente local) y para kisora.css en cada .html. No tocar los
archivos fuente: generar .min.css y .min.js y apuntar los HTML a esos.
Medir el peso antes y después.
```

### Prompt 3 — Flow.cl (SOLO cuando un cliente pida pagar)

```
Reescribe app/pasarela.py: reemplaza Stripe por Flow.cl (flow.cl/docs).
- Config en /etc/kisora/flow.json: api_key, secret_key, url_confirmacion,
  url_retorno.
- crear_orden(plan, correo, slug) → POST a Flow /payment/create,
  devuelve URL de pago.
- verificar_webhook(cuerpo, firma) → valida firma HMAC-SHA256 con
  secret_key.
- activar_por_webhook() sin cambios en la lógica de activación.
- Moneda CLP, sin conversión.
- pip install requests (no SDK propietario).
- Rutas: POST /api/pasarela/crear y POST /api/pasarela/confirmar.
- Probar con el sandbox de Flow antes de producción.
```

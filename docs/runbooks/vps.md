# VPS Runbook (Hostinger KVM 8, Almanya, Debian 12)

Bu belge sunucunun ilk kurulumunu, günlük deploy akışını ve sık yapılan işlemleri anlatır.
Mimari gerekçeler: [ADR 0001](../adr/0001-self-hosted-supabase.md).

## Genel bakış

```
/opt/egebelik/
├── env/                  # chmod 700; production.env, staging.env (sırlar burada, repoda değil)
├── infra/
│   ├── production/       # GitHub Actions'ın production deploy'unda eşitlediği infra/ kopyası
│   └── staging/          # main'e her birleştirmede eşitlenen kopya
└── data/
    ├── production/       # db/, storage/, snippets/, pre-migration-dumps/
    └── staging/
```

* Her ortam ayrı bir Compose projesidir: `egebelik-production`, `egebelik-staging`.
* 80/443'te sunucunun **mevcut apache2**'si çalışmaya devam eder. eGebelik için iki vhost eklenir
  (`infra/apache/`); TLS'i Let's Encrypt (certbot) sağlar ve uygulamaya `127.0.0.1:3100` (production)
  ve `127.0.0.1:3101` (staging) üzerinden proxy yapılır. Diğer sitelere dokunulmaz.
* Supabase API'si, Postgres ve Studio iç ağdadır;
  Studio'ya SSH tüneliyle erişilir (production `127.0.0.1:8001`, staging `127.0.0.1:8002`).
* `main`'e birleşen her PR, CI yeşilse **staging**'e otomatik deploy edilir.
  **Production** yalnızca elle ve GitHub onayıyla deploy edilir.

## İlk kurulum (bir kez)

### 1. Sunucuyu kontrol et

Sunucu **Debian 12 (bookworm)** ve üzerinde çalışan başka servisler var. eGebelik onlara dokunmadan,
kendi container'larında çalışır. Başlamadan önce:

```bash
cat /etc/os-release                 # Debian 12 veya Ubuntu 22.04+ olmalı
ss -ltnp | grep -E ':(3100|3101|8001|8002)\b'   # eGebelik'in yerel portları boş olmalı
docker --version; docker compose version   # Docker kuruluysa Compose v2 eklentisi de olmalı
```

* 80/443 mevcut apache2'de kalır; eGebelik onun arkasında çalışır.
* Bu yerel portlardan biri doluysa betik hiçbir şeyi değiştirmeden durur.
* Docker zaten kuruluysa betik onu yeniden kurmaz.

### 2. DNS

Alan adı panelinde üç **A** kaydı (IPv6 varsa **AAAA** da) VPS'in IP adresine:
`egebelik.com`, `www.egebelik.com`, `staging.egebelik.com`.

### 3. Deploy anahtarı üret (kendi bilgisayarında)

```bash
ssh-keygen -t ed25519 -N "" -C "egebelik-github-deploy" -f egebelik_deploy
```

`egebelik_deploy.pub` sunucuya, `egebelik_deploy` (gizli anahtar) GitHub'a gidecek. Bu dosyaları başka yerde saklama.

### 4. Sunucuyu hazırla (root olarak)

```bash
git clone --depth 1 https://github.com/mukaanyes/eGebelik.git /root/egebelik-src
bash /root/egebelik-src/infra/scripts/bootstrap-server.sh "ssh-ed25519 AAAA... egebelik-github-deploy"   # egebelik_deploy.pub içeriği
```

Varsayılan olarak betik yalnızca eGebelik'in ihtiyaçlarını kurar: Docker (yoksa), fail2ban, otomatik
güvenlik güncellemeleri, `deploy` kullanıcısı ve `/opt/egebelik` dizinleri.
Tam sistem yükseltmesi (`apt upgrade`) yapmaz.

Sistemi etkileyen iki adım isteğe bağlıdır; mevcut servisleri bildiğinden emin olunca ekle:

* `--firewall`: ufw'yi açar; 22/80/443 ve **şu an dinlenen tüm genel portlar** açık kalır. Sunucuda
  başka bir güvenlik duvarı (iptables/nftables kuralları, Hostinger paneli) varsa önce onu kontrol et.
* `--harden-ssh`: SSH'ta parola girişini kapatır (root yalnızca anahtarla). Kendi anahtarınla giriş
  yapabildiğinden ve sunucuya parola ile giren başka kimse olmadığından emin ol.

### 5. Ortam dosyalarını üret (deploy kullanıcısı olarak)

```bash
sudo -iu deploy
git clone --depth 1 https://github.com/mukaanyes/eGebelik.git /tmp/egebelik-src
cp -r /tmp/egebelik-src/infra /opt/egebelik/infra/production
cp -r /tmp/egebelik-src/infra /opt/egebelik/infra/staging
rm -rf /tmp/egebelik-src

# SMTP: sunucudaki mail servisi. Aynı makinedeyse host.docker.internal kullan; servis Docker ağlarından
# gelen bağlantıyı kabul etmeli (ör. Postfix: inet_interfaces ve mynetworks'e 172.16.0.0/12 ekle).
export SMTP_HOST=host.docker.internal SMTP_PORT=587 SMTP_USER=... SMTP_PASS=... SMTP_ADMIN_EMAIL=noreply@egebelik.com
bash /opt/egebelik/infra/production/scripts/generate-secrets.sh production
bash /opt/egebelik/infra/production/scripts/generate-secrets.sh staging
```

Hostinger'ın e-posta hizmetini kullanıyorsan `SMTP_HOST=smtp.hostinger.com SMTP_PORT=465` gibi değerler gir.
Mailin spam'e düşmemesi için alan adında SPF, DKIM ve DMARC kayıtları tanımlı olmalı.

### 6. Apache vhost'larını ekle (root olarak, DNS kayıtları yayıldıktan sonra)

```bash
bash /root/egebelik-src/infra/scripts/setup-apache.sh production sen@ornek.com
bash /root/egebelik-src/infra/scripts/setup-apache.sh staging sen@ornek.com   # staging kullanıcı adı ve parolasını sorar
```

Betik her ortam için şunları yapar:
1. `certbot` ve `apache2-utils` kurar; `proxy`, `proxy_http`, `headers`, `rewrite`, `ssl` modüllerini
   açar (çoğu zaten açıktır).
2. Önce yalnızca HTTP vhost'u ekler ve Let's Encrypt sertifikasını webroot yöntemiyle alır.
3. Ardından tam vhost'u (`infra/apache/egebelik-<ortam>.conf`) kurar.

Her adımdan önce `apache2ctl configtest` çalışır; test geçmezse değişikliği geri alır ve apache'yi
eski hâliyle bırakır. Sertifikalar certbot'un zamanlayıcısıyla kendiliğinden yenilenir.
Uygulama ilk deploy'a kadar ayakta olmadığı için bu adımdan sonra site 503 verir; bu normal.

vhost dosyası değişirse (repo'da `infra/apache/`) aynı komutu tekrar çalıştırmak yeterli.

### 7. GitHub ayarları

* **Settings → Secrets and variables → Actions → Repository secrets:**
  * `VPS_HOST`: sunucunun IP adresi veya alan adı
  * `VPS_SSH_KEY`: `egebelik_deploy` dosyasının içeriği
  * `VPS_KNOWN_HOSTS`: kendi bilgisayarında `ssh-keyscan -t ed25519 <VPS_HOST>` çıktısı
* **Settings → Environments:** `staging` ve `production` ortamlarını oluştur. `production` için
  **Required reviewers** seç (kendin) ve "Deployment branches" olarak yalnızca `main`'e izin ver.

### 8. İlk deploy

Actions → **Deploy** → Run workflow → `staging`, etiket boş. Bitince https://staging.egebelik.com açılmalı.
Ardından aynı ekrandan `production` ve staging'de çalışan etiketi (`sha-…`) seç; onay verince production'a gider.

### 9. Uptime izleme

Ücretsiz bir harici servis (ör. UptimeRobot) ile şu adresleri izle:
`https://egebelik.com/api/health` ve `https://staging.egebelik.com/api/health` (parola istemez).

## Günlük işlemler

### Deploy

* Staging: PR'ı `main`'e birleştir; gerisi otomatik.
* Production: Actions → Deploy → `production` + staging'de denenmiş etiket → onay.

`deploy.sh` sırasıyla: imajları çeker, veritabanını başlatır, imajın içindeki migrasyonlardan henüz
uygulanmamış olanları (production'da önce diske tek seferlik `pg_dump` alarak) tek tek transaction içinde uygular,
stack'i başlatır ve sağlık kontrollerini bekler.

### Geri alma

```bash
sudo -iu deploy
bash /opt/egebelik/infra/production/scripts/deploy.sh production sha-<önceki>
```

Önceki etiket her deploy'un sonunda yazdırılır. Migrasyonlar geriye dönük uyumlu olduğu için şemaya dokunulmaz.

### Studio'ya erişim

```bash
ssh -L 8001:127.0.0.1:8001 deploy@<VPS_HOST>    # staging için 8002
```

Tarayıcıda http://localhost:8001, giriş bilgileri `/opt/egebelik/env/production.env` içindeki
`DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD`. **Şema değişikliğini Studio'dan yapma**; yalnızca migrasyon dosyaları.

### Loglar ve durum

```bash
cd /opt/egebelik/infra/production
C="docker compose -p egebelik-production --env-file /opt/egebelik/env/production.env -f supabase/docker-compose.yml -f stack/compose.yml"
$C ps
$C logs --tail 100 app
```

## Bilinen riskler

* **Yedek yok (bilinçli karar, 2026-11-28).** Disk arızası veya hatalı bir işlem verinin tamamen kaybı demektir.
  Gerçek kullanıcı verisi gelmeden önce sunucu dışı, şifreli yedek kurulmalı (PROJECT_PLAN.md §6.5).
* **KVKK:** Sunucu Almanya'da. Gerçek sağlık verisi gelmeden önce standart sözleşme veya Türkiye'ye taşıma kararı verilmeli (§6.1).
* Supabase sürümü `infra/supabase/UPSTREAM.md`'de sabit; güncellemeler önce staging'de denenir.

# Uygulama durumu · 0.1.0

Bu sürüm Phase 0 ve Phase 1 için çalışan ilk JS/TS tarama akışını içerir. Tam MVP için Python, Agent Audit ve VS Code aşamaları gerekir.

## Phase 0 · Geliştirme ortamı

Çekirdek ve CLI ayrı pnpm paketleridir. TypeScript proje referansları derleme sırasını belirler. İlk iki test, derlenmiş CLI'ın çekirdek sürümünü verdiğini ve hatalı komutu reddettiğini doğruladı.

## Phase 1 · Çalışan kapsam

- `packages/core/src/discovery.ts` kaynakları listeler. İç içe .gitignore kurallarını, filtreleri ve yaygın çıktı, gizli dosya ve bağımlılık dışlamalarını uygular. Sembolik bağlantıların içine girmez.
- `compiler.ts` TypeScript Compiler API'ye yalnızca keşfedilen dosyaları sunar. Kök tsconfig veya jsconfig içindeki baseUrl, paths ve jsxFactory seçeneklerini kullanır. Proje betiklerini, eklentilerini ve bağımlılıklarını yüklemez.
- `bindings.ts` ve `graph.ts` üst düzey adları, kullanım ve çağrıları, yeniden dışa aktarımları, doğrudan require çağrılarını, sabit metinli dinamik importları ve açık dosya referanslarını izler.
- `entries.ts` paket girişlerini, basit çalıştırma betiklerini, bazı dosya adı geleneklerini ve elle eklenen kökleri toplar. `rules.ts` adayları üretir.
- `apps/cli` metin ve sürümlü JSON çıktısı verir. Analiz çekirdeği CLI ve VS Code'dan bağımsızdır.

## Doğrulama

Windows üzerinde Node.js 24.18.0, pnpm 11.18.0 ve TypeScript 5.9.3 kullanıldı.

| Kontrol | Gözlenen sonuç |
| --- | --- |
| `pnpm run verify` | Tip kontrolü, lint, derleme ve 5 dosyadaki 31 test geçti. |
| `node apps/cli/dist/index.js scan tests/fixtures/mixed` | 5 dosyada 1 import, 2 bildirim ve 1 erişilemeyen dosya adayı. |
| `node apps/cli/dist/index.js scan tests/fixtures/clean --format json` | 5 dosyada 0 aday. JSX, tip kullanımı, yan etkiler ve yeniden dışa aktarımlar korundu. |
| `node apps/cli/dist/index.js scan packages/core/src --format json` | 8 dosya, 0 aday ve 0 tanılama mesajı. |
| `node apps/cli/dist/index.js scan . --exclude tests/fixtures/ --format json` | 16 dosya, 0 aday, kısmi kapsam. Kök tsconfig proje referansları nedeniyle dosya erişilebilirliği kuralı çalışmadı. |

Örnekler ve geçici test projeleri gerçek derleyici ve CLI ile çalıştırıldı. Kısıtlı Windows ortamı geçici dizin bağlantısı oluşturamadığından bu yetkiyle tüm testler yeniden çalıştırıldı. Bağlantı testi atlanmadı. Büyük ve bağımsız depolarda doğruluk veya performans ölçümü yapılmadı.

## Bilinen sınırlar

- JS, JSX, TS, TSX, MJS, CJS, MTS ve CTS kaynakları desteklenir. Bildirim dosyaları, bağımlılık dizinleri ve yaygın üretilmiş çıktılar atlanır. Tüm gizli dosyaları tanıma garantisi yoktur.
- Tek sanal derleyici programı kullanılır. Tam proje referansları, kalıtılmış ayarlar, her paketin ayrı yapılandırması ve tip kitaplıkları çözülmez. Standart paket adları dış bağımlılık kabul edilebilir. Tam tip denetimi yapılmaz.
- Tespit üst düzey basit değişken, işlev, sınıf ve import bağlamalarıyla sınırlıdır. İç içe bildirimler, metotlar, destructuring ve kapsamlı CommonJS export analizi yoktur. Bazı JSDoc kullanımları, dekoratörler ve JSX kalıpları korunur. Framework keşfi sınırlıdır.
- Kökler ve çözümleme sezgiseldir. Dinamik yükleme, yansıma ve dış tüketiciler yanlış sonuçlara yol açabilir. Dosya başına 1 MiB, toplam 32 MiB girdi, 2.500 kaynak, 50.000 dizin girdisi, 48 klasör ve 256 AST derinliği sınırları uygulanır. Bunlar kesin bellek veya zaman sınırı sağlamaz.
- Tarama senkrondur. Çalışan görev iptali, yalıtılmış işçiler, önbellek, bastırma ayarları ve artımlı tarama yoktur. Otomatik kod silme, kaynak yükleme veya yapay zekâya yazarlık atfı yapılmaz.

## Sonraki adım

Phase 2'de Python AST adaptörü ve gerçek örneklerle başlayın. Çoklu TS proje yapılandırmasını, belirsiz kenarları ve kısmi tarama raporlarını iyileştirin. Ardından iptal, sınırlandırılmış işçiler, yapılandırma, bastırma ve önbelleği sınayın. Agent Audit Phase 3'e, VS Code ve VSIX doğrulaması Phase 4'e aittir.

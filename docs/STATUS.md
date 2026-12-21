# Uygulama durumu · 0.1.0

Bu sürüm Phase 0 ve Phase 1 için çalışan ilk JS/TS tarama akışını içerir. VS Code eklentisi ve yerel MCP bileşeni aynı çekirdeği kullanır. Python, Agent Audit ve kapsamlı editör testleri henüz tamamlanmadı.

## Phase 0 · Geliştirme ortamı

Çekirdek ve CLI ayrı pnpm paketleridir. TypeScript proje referansları derleme sırasını belirler. İlk iki test, derlenmiş CLI'ın çekirdek sürümünü verdiğini ve hatalı komutu reddettiğini doğruladı.

## Phase 1 · Çalışan kapsam

- `packages/core/src/discovery.ts` kaynakları listeler. İç içe .gitignore kurallarını, filtreleri ve yaygın çıktı, gizli dosya ve bağımlılık dışlamalarını uygular. Sembolik bağlantıların içine girmez.
- `compiler.ts` TypeScript Compiler API'ye yalnızca keşfedilen dosyaları sunar. Kök tsconfig veya jsconfig içindeki baseUrl, paths ve jsxFactory seçeneklerini kullanır. Proje betiklerini, eklentilerini ve bağımlılıklarını yüklemez.
- `bindings.ts` ve `graph.ts` üst düzey adları, kullanım ve çağrıları, yeniden dışa aktarımları, doğrudan require çağrılarını, sabit metinli dinamik importları ve açık dosya referanslarını izler.
- `entries.ts` paket girişlerini, basit çalıştırma betiklerini, bazı dosya adı geleneklerini ve elle eklenen kökleri toplar. `rules.ts` adayları üretir.
- `apps/cli` geliştirme ve geriye dönük uyumluluk testleri için korunuyor. VSIX ve bağımsız MCP paketlerinde bu arayüz yok.

## VS Code ve yerel MCP

- [VS Code eklentisi](../apps/vscode/README.md) kayıtlı dosyaları ayrı bir iş parçacığında tarar. Yan panelde gruplama, arama, kanıtlar, konuma gitme ve iptal bulunur. Dosya görünümü de klasörü tarar. `deadwood.scanOnSave` açıldığında kayıt sonrası tam tarama yapılır.
- [MCP bileşeni](../apps/mcp/README.md) istemcinin başlattığı yerel bir işlemdir. `deadwood_scan` özet ve sayfalı sonuçlar, `deadwood_explain` tek bir adayın kanıtlarını verir. Her istek başlangıçta seçilen klasörü yeniden tarar.
- Eklentinin taraması güvenilen yerel klasörlerle sınırlıdır. Harici MCP istemcilerinde kullanıcı tarama klasörünü kendisi seçer. Bağlı istemci bulguları kendi modeline iletebilir.

## Doğrulama

Windows üzerinde Node.js 24.18.0, pnpm 11.18.0, TypeScript 5.9.3 ve VS Code 1.151.0 kullanıldı.

| Kontrol | Gözlenen sonuç |
| --- | --- |
| `pnpm run verify` | Tip kontrolü, lint, derleme ve 7 dosyadaki 39 test geçti. |
| [Örnek proje](../tests/fixtures/mixed) | 5 dosyada 1 import, 2 bildirim ve 1 erişilemeyen dosya adayı. `src/legacy.js` ek giriş noktası olunca 3 aday kaldı. |
| [Temiz örnek](../tests/fixtures/clean) | 0 aday. JSX, tip kullanımı, yan etkiler ve yeniden dışa aktarımlar korundu. |
| [MCP testleri](../tests/mcp.test.ts) | Gerçek stdio bağlantısı, filtreler, sayfalama, kanıtlar, geçersiz parametreler, güncelliğini yitiren kimlik ve kısmi kapsam sınandı. |
| `pnpm run package:vsix` | Logo, analiz motoru ve yerel MCP bileşeni aynı VSIX içine paketlendi. |
| [VS Code testi](../tests/host.cjs) | Ayrı profilde kurulan eklenti 4 proje ve 3 dosya bulgusu döndürdü. İlk satırın 32. sütununa geçiş, temizleme ve iptal doğrulandı. Eklentinin sunduğu MCP tanımıyla başlatılan işlem aynı 4 adayı döndürdü. |

Deadwood [Visual Studio Marketplace’te](https://marketplace.visualstudio.com/items?itemName=k1yr5.deadwood) `k1yr5.deadwood` kimliğiyle yayımlandı. VS Code testi `verify` dışında, yerelde derlenen VSIX ile çalıştırıldı. Marketplace üzerinden kurulum, oturum açılmış bir yapay zekâ hizmetiyle sohbet, en düşük desteklenen editör sürümü ve diğer işletim sistemleri doğrulanmadı. Büyük bağımsız depolarda doğruluk, hız veya token tasarrufu ölçülmedi.

## Bilinen sınırlar

- JS, JSX, TS, TSX, MJS, CJS, MTS ve CTS kaynakları desteklenir. Bildirim dosyaları, bağımlılık dizinleri ve yaygın üretilmiş çıktılar atlanır. Tüm gizli dosyaları tanıma garantisi yoktur.
- Tek sanal derleyici programı kullanılır. Tam proje referansları, kalıtılmış ayarlar, her paketin ayrı yapılandırması ve tip kitaplıkları çözülmez. Standart paket adları dış bağımlılık kabul edilebilir. Tam tip denetimi yapılmaz.
- Tespit üst düzey basit değişken, işlev, sınıf ve import bağlamalarıyla sınırlıdır. İç içe bildirimler, metotlar, destructuring ve kapsamlı CommonJS export analizi yoktur. Bazı JSDoc kullanımları, dekoratörler ve JSX kalıpları korunur. Framework keşfi sınırlıdır.
- Kökler ve çözümleme sezgiseldir. Dinamik yükleme, yansıma ve dış tüketiciler yanlış sonuçlara yol açabilir. Dosya başına 1 MiB, toplam 32 MiB girdi, 2.500 kaynak, 50.000 dizin girdisi, 48 klasör ve 256 AST derinliği sınırları uygulanır. Bunlar kesin bellek veya zaman sınırı sağlamaz.
- VS Code işçisi için 90 saniyelik zaman sınırı uygulanır. Bağımsız MCP çağrılarında aynı sınır veya etkin tarama iptali yoktur. Artımlı tarama, önbellek ve bastırma ayarları henüz yoktur. Otomatik kod silme ve yazarlık atfı yapılmaz.

## Sonraki adım

[Plan](PLAN.md) Python AST desteğini, çoklu proje yapılandırmasını ve oturumlar arası karşılaştırmayı ayrı aşamalarda ele alıyor. Editör tarafında çok klasörlü projeler, art arda kayıtlar ve farklı platformlarla doğrulama gerekiyor.

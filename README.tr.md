<p align="center">
  <img src="docs/assets/deadwood.png" width="160" height="160" alt="Deadwood logosu" />
</p>

<h1 align="center">Deadwood</h1>

<p align="center">
  <strong>Kod değişikliklerinden sonra geride kalan parçaları bul.</strong><br/>
  JavaScript ve TypeScript · VS Code eklentisi · Yerel MCP<br/><br/>
  <strong><a href="https://marketplace.visualstudio.com/items?itemName=k1yr5.deadwood">VS Code Marketplace’ten yükle</a></strong> · <strong><a href="https://open-vsx.org/extension/k1yr5/deadwood">Open VSX</a></strong>
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=k1yr5.deadwood"><img src="https://vsmarketplacebadges.dev/version-short/k1yr5.deadwood.svg?style=flat-square" alt="VS Code Marketplace" /></a>
  <a href="https://open-vsx.org/extension/k1yr5/deadwood"><img src="https://img.shields.io/open-vsx/v/k1yr5/deadwood?style=flat-square&label=Open%20VSX" alt="Open VSX Sürümü" /></a>
  <a href="https://open-vsx.org/extension/k1yr5/deadwood"><img src="https://img.shields.io/open-vsx/dt/k1yr5/deadwood?style=flat-square&label=Open%20VSX%20indirme" alt="Open VSX İndirme Sayısı" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="#hızlı-başlangıç">Hızlı başlangıç</a> · <a href="docs/PLAN.md">Geliştirme planı</a> · <a href="docs/STATUS.md">Doğrulama ve sınırlar</a> · <a href="LICENSE">MIT</a>
</p>

Eski modülü hâlâ çağıran bir yer var mı? Deadwood importları ve sembol başvurularını izler. **Kullanılmayan importları, kullanılmayan bildirimleri ve bilinen giriş noktalarından ulaşılamayan dosyaları** incelemeniz için listeler.

| Nerede kullanılır? | Ne sağlar? |
| --- | --- |
| [VS Code](apps/vscode/README.md) | Yan panel, Problems görünümünde uyarılar, ilgili satıra geçiş ve bulgunun dayandığı kanıtlar. |
| [Yerel MCP](apps/mcp/README.md) | Kodlama asistanı için kısa özet, filtrelenmiş sonuçlar ve seçilen bulguya özel açıklama. |

İkisi de aynı analiz motorunu kullanır. Tarama bilgisayarınızda çalışır. API anahtarı veya sunucu kiralamanız gerekmez. Deadwood taranan projenin kodunu çalıştırmaz ve dosyalarınızı değiştirmez.

## Hızlı başlangıç

1. Deadwood’u [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=k1yr5.deadwood) veya [Open VSX Registry](https://open-vsx.org/extension/k1yr5/deadwood) (Cursor, Windsurf, VSCodium, Antigravity) üzerinden yükleyin. VS Code masaüstünde (1.105 veya üzeri) **Extensions** bölümünde `@id:k1yr5.deadwood` aramasıyla da eklentiyi bulabilirsiniz.
2. Güvendiğiniz yerel proje klasörünü açın. Değişikliklerinizi kaydedin ve soldaki Deadwood kafatası simgesine tıklayın.
3. **Scan workspace** ile klasörü tarayın. Ada, kurala veya yola göre filtreleyin. Bulguya tıklayarak ilgili satıra gidin. Güven düzeyini genişleterek kanıtları ve sınırlamaları inceleyin.

**Current file** seçeneği, başvuruları çözmek için klasörün tamamını tarar ve yalnızca açık dosyanın sonuçlarını gösterir. Kaydettikten sonra yeniden tarama için `deadwood.scanOnSave` ayarını açabilirsiniz. Bu özellik varsayılan olarak kapalıdır.

## Örnek tarama

[Örnek proje klasörünü](tests/fixtures/mixed) doğrudan VS Code’da açıp tarayın. Beş dosyada dört aday görünür. `stale` kullanılmayan bir import, `spare` ve `abandoned` kullanılmayan bildirimlerdir. `legacy.js` dosyasına giriş noktasından ulaşan bir yol bulunamaz.

```mermaid
flowchart LR
    start["start.ts"] --> api["lib/api.ts"]
    start --> init["install.js"]
    start -.-> lazy["lazy.ts"]
    old["legacy.js"]
    style start fill:#65f6cb,color:#092220,stroke:#378675
    style old fill:#271e22,color:#ffbe8b,stroke:#f5ae78,stroke-dasharray:5 4
```

Sisteminiz `legacy.js` dosyasını ayrı bir görev olarak çalıştırıyorsa `deadwood.entryPoints` listesine `src/legacy.js` ekleyip yeniden tarayın. Dosya uyarısı kaybolur ve üç aday kalır. `install.js` yan etkisi için yüklenir. `lazy.ts` sabit bir dosya adıyla dinamik olarak çağrılır. İkisi de erişilebilir kabul edilir.

[İlk taramanın JSON raporunu](docs/examples/mixed.json) inceleyebilir ve [temiz örnekte](tests/fixtures/clean) sıfır aday döndüğünü kontrol edebilirsiniz.

## Yerel MCP ve token kullanımı

Eklenti her güvenilir yerel klasör için VS Code’a bir MCP tanımı sunar. İstemci ihtiyacı olduğunda paketteki işlemi başlatır ve standart girdi/çıktı üzerinden iletişim kurar. Ağ portu açılmaz. Otomatik keşfi `deadwood.enableMcp` ile kapatabilirsiniz.

Başka bir istemci için **Copy MCP config** ile ayarları kopyalayın veya [bağımsız kurulum rehberine](apps/mcp/README.md) bakın. Kopyalanan ayarlar kurulu eklentinin dosyasını kullanır. Harici istemci için Node.js 22.13 veya üzeri gerekir.

| İstek | Araç çağrısı |
| --- | --- |
| Önce kapsamı ve sayıları göster | `deadwood_scan({"limit":0})` |
| Ulaşılamayan ilk üç dosyayı getir | `deadwood_scan({"rule":"orphan-file","limit":3})` |
| Bir bulgunun kanıtlarını açıkla | `deadwood_explain({"id":"<bulgunun kimliği>"})` |

**Yerel tarama model tokenı tüketmez.** İstemci sonuçları modele ilettiğinde token harcanabilir. Dosya yolları ve sembol adları da paylaşılabilir. Önce özeti, ardından yalnızca ilgili bulguları istemek bağlamı küçültebilir. Deadwood tüketimi ölçmez ve sabit bir tasarruf oranı garanti etmez.

## Bulguları yorumlama

| Kural | Kanıt | İncelemede dikkat edilecekler |
| --- | --- | --- |
| `unused-import` | Yerel import adına çözümlenen kullanım yok. | Modül yüklenirken yan etki oluşturabilir. |
| `unused-declaration` | Üst düzey işlev, sınıf veya basit değişkene kendi dışından çözümlenen başvuru yok. | Dekoratörler, tarayıcı küreselleri ve çalışma zamanı kullanımlarını kontrol edin. |
| `orphan-file` | Bilinen başlangıçlardan dosyaya çözümlenmiş bağımlılık yolu yok. | Otomatik keşfi ve depo dışından erişimi kontrol edin. |

`coverage: "partial"` görülürse önce `diagnostics` alanına bakın. Bu durumda dosya erişilebilirliği kuralı durur, kalan bulguların güven düzeyi düşer. `complete` yalnızca seçilen dosyalarda ve desteklenen analiz kapsamında kayıtlı bir eksik olmadığını gösterir. Güven düzeyi istatistiksel olasılık değildir.

Dinamik yükleme ve dış tüketiciler kullanımları gizleyebilir. Tarama en fazla 2.500 kaynak dosyası, dosya başına 1 MiB ve toplam 32 MiB girdiyi kapsar. Deadwood kodun kim tarafından yazıldığını belirlemez veya otomatik silme yapmaz. Python ve oturum karşılaştırması [geliştirme planında](docs/PLAN.md) yer alıyor.

## Geliştirme

Kaynaktan derlemek için Node.js 22.13 veya üzeri ve pnpm 11.18.0 kullanın. Aşağıdaki komutlar dosyaları yerelde oluşturur.

```sh
git clone https://github.com/VSForce/Deadwood.git
cd Deadwood
pnpm install --frozen-lockfile
pnpm run verify
pnpm run package:vsix
```

- `dist/deadwood.vsix` eklentiyi, analiz motorunu ve yerel MCP bileşenini içerir. Kendi derlediğiniz sürümü yüklemek için **Extensions → … → Install from VSIX…** yoluyla bu dosyayı seçin.
- `apps/mcp/dist/deadwood-mcp.cjs` bağımsız MCP dosyasıdır. Dağıtırken `THIRD-PARTY-NOTICES.txt` ve MIT lisansını yanında tutun.
- `verify` tipleri ve biçimi denetler, projeyi derler ve testleri çalıştırır. Testler için geçici dizin bağlantısı oluşturma izni gerekir. [VS Code testi](tests/host.cjs) ayrıca çalıştırılır.

[JSON sözleşmesi](docs/REPORT.md) · [Doğrulama ve sınırlar](docs/STATUS.md) · [MIT lisansı](LICENSE)

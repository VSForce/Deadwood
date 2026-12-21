<p align="center">
  <img src="docs/assets/ghost.png" width="160" height="160" alt="GhostCode logosu" />
</p>

<h1 align="center">GhostCode</h1>

<p align="center">
  <strong>Yapay zekânın geride bıraktığı kodu bul.</strong><br/>
  JavaScript ve TypeScript için yerel statik analiz
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="#hızlı-başlangıç">Hızlı başlangıç</a> · <a href="docs/PLAN.md">Geliştirme planı</a> · <a href="docs/STATUS.md">Doğrulama ve sınırlar</a> · <a href="LICENSE">MIT</a>
</p>

GhostCode, JavaScript ve TypeScript depolarında kullanılmıyor olabilecek import ve bildirimleri, ayrıca bilinen giriş noktalarından erişilemeyen dosyaları gösterir. Sonuçlar insan incelemesi içindir. GhostCode kodu kimin yazdığını belirlemez, dosyaları değiştirmez ve taranan projeyi çalıştırmaz.

## Kod incelemesinde nasıl kullanılır?

Yeni bir giriş noktası yazdıktan sonra eski modülün hâlâ çağrılıp çağrılmadığını merak ediyorsanız GhostCode ile tarayın. Araç dosya yollarını, ilgili satırları ve hangi kullanımları bulamadığını gösterir. Harici görevleri ve başlangıçta çalışan kodu kontrol ettikten sonra değişikliğe karar verebilirsiniz.

**Yerel tarama model tokenı tüketmez.** Bir kodlama ajanına yalnızca ilgili bulguları ve dosyaları vermek daha az bağlam kullanmasına yardımcı olabilir. GhostCode ajanın bağlamını otomatik değiştirmez, tüketimi ölçmez ve belirli bir tasarruf oranı garanti etmez.

## Hızlı başlangıç

Node.js 22.13 veya üzeri ve pnpm 11.18.0 kullanın. Komutları GhostCode kök klasöründen çalıştırın. İlk kurulum için paket kayıt deposuna erişim gerekebilir. Kurulumdan sonra tarama çevrimdışı çalışır.

```sh
git clone https://github.com/VSForce/GhostCode.git
cd GhostCode
pnpm install --frozen-lockfile
pnpm run verify
node apps/cli/dist/index.js scan tests/fixtures/mixed
node apps/cli/dist/index.js scan tests/fixtures/clean --format json
```

İlk örnekte `stale`, `spare`, `abandoned` ve `src/legacy.js` için dört aday bulunur. İkinci örnekte `findings` boş olmalıdır. Derlenmiş CLI mevcutsa doğrudan tarama komutlarını kullanabilirsiniz. Kaynağı değiştirdiğinizde `pnpm run build` ile yeniden derleyin.

```mermaid
flowchart LR
    start["start.ts"] --> api["lib/api.ts"]
    start --> init["install.js"]
    start -.-> lazy["lazy.ts"]
    old["legacy.js"]
    style start fill:#65f6cb,color:#092220,stroke:#378675
    style old fill:#271e22,color:#ffbe8b,stroke:#f5ae78,stroke-dasharray:5 4
```

[Gerçek JSON raporunu inceleyin](docs/examples/mixed.json). Örneğin sisteminiz `legacy.js` dosyasını ayrı bir görev olarak çalıştırıyorsa onu ek bir başlangıç noktası olarak tanımlayın.

```sh
node apps/cli/dist/index.js scan tests/fixtures/mixed --entry src/legacy.js
```

Bu komutla dosya uyarısı kaybolur ve üç aday kalır. `install.js` yalnızca yan etkisi için yüklendiği, `lazy.ts` ise sabit bir dosya adıyla dinamik olarak çağrıldığı için ikisi de erişilebilir kabul edilir.

## Kendi projenizi tarayın

```powershell
node apps/cli/dist/index.js scan "C:\Projeler\uygulama" --format json
node apps/cli/dist/index.js scan "C:\Projeler\uygulama" --entry src/start.ts --exclude "examples/**"
```

| Seçenek | Davranış |
| --- | --- |
| `scan [klasör]` | Varsayılan hedef geçerli klasördür. |
| `--format text` veya `--format json` | Varsayılan çıktı metindir. JSON modunda stdout tek bir rapor içerir. |
| `--entry dosya` | Tarama köküne göre ek giriş noktası tanımlar. Otomatik bulunan kökler korunur. |
| `--include desen`, `--exclude desen` | Gitignore desenleriyle dosya seçimini daraltır. Desenleri tırnak içine alın. |
| `--version`, `--help` | Sürümü veya kullanım bilgisini gösterir. |

Son üç yol seçeneği tekrarlanabilir. Dahil etme deseni, Git tarafından dışlanan veya güvenlik için atlanan dosyaları geri eklemez. Kapsamı daraltmak bazı kullanımları görünmez kılabilir.

Çıkış kodu **0** taramanın sonuç ürettiğini belirtir. Bulgular ve kısmi kapsam da bu kodu döndürür. **1** tarama hatası, **2** kullanım hatasıdır. Hatalar stderr'e yazılır.

## Bulguları yorumlama

| Kural | Kanıt | İncelemede dikkat edilecekler |
| --- | --- | --- |
| `unused-import` | Yerel import adına çözümlenen kullanım yok. | Modül yüklenirken yan etki oluşturabilir. |
| `unused-declaration` | Üst düzey işlev, sınıf veya basit değişkene kendi dışından çözümlenen başvuru yok. | Dekoratörler, tarayıcı küreselleri ve çalışma zamanı kullanımlarını kontrol edin. |
| `orphan-file` | Bilinen başlangıçlardan dosyaya çözümlenmiş bağımlılık yolu yok. | Otomatik keşfi ve depo dışından erişimi kontrol edin. |

`coverage: "partial"` görülürse önce `diagnostics` alanına bakın. Bu durumda dosya erişilebilirliği kuralı durur, kalan bulguların güven düzeyi düşer. `complete` yalnızca seçilen dosyalarda ve desteklenen analiz kapsamında kayıtlı bir eksik olmadığını gösterir. Güven düzeyi istatistiksel olasılık değildir.

## Çekirdeği kullanma

```ts
import { analyzeProject, scan } from "@ghostcode/core";

const report = scan("tests/fixtures/mixed");
const { graph } = analyzeProject("tests/fixtures/clean");
```

`scan` rapor döndürür. `analyzeProject` aynı raporu ve dosya, modül, sembol düğümlerini içeren bağımlılık grafını döndürür. [JSON sözleşmesi](docs/REPORT.md) ve [TypeScript tipleri](packages/core/src/types.ts) alanları tanımlar.

## Geliştirme

- `pnpm run typecheck` kaynak ve test tiplerini doğrular.
- `pnpm run lint` Biome ile kodu ve biçimi denetler.
- `pnpm run test` çekirdeği ve CLI'ı derleyip Vitest'i çalıştırır. Testler geçici dizin bağlantısı oluşturabilmelidir.
- `pnpm run verify` bu kontrolleri tek komutta çalıştırır.

Test projeleri yalnızca tarama girdisidir. Vitest test seçimi `tests/*.test.ts` ile sınırlıdır. Paketler henüz yayımlanmadı. VS Code eklentisi, Python ve Agent Audit ileriki aşamalardadır.

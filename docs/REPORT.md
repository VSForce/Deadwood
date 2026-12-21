# JSON raporu · v1

Bu belge çekirdeğin tam raporunu açıklar. [Örnek rapor](examples/mixed.json) ve [TypeScript tipleri](../packages/core/src/types.ts) alanları gösterir. Geliştirici testleri için korunan `apps/cli` bu raporu JSON olarak üretir. [Yerel MCP araçları](../apps/mcp/README.md) özet ve tekil açıklama için ayrı yanıtlar döndürür.

| Alan | Anlamı |
| --- | --- |
| `schemaVersion`, `analyzerVersion` | Rapor şeması ve analiz motoru sürümü. |
| `filesScanned` | Analize alınan kaynak dosyası sayısı. Sözdizimi hatalı girdiler bu sayıya dahildir. |
| `entryPoints` | Dosya grafında yürüyüşün başladığı sıralı göreli yollar. |
| `coverage` | `complete` veya `partial`. Kısmi analizde `orphan-file` üretilmez. |
| `diagnostics` | Kod, göreli yol, açıklama ve mümkünse konum. Ayrıştırma, çözümleme ve kapsam eksiklerini bildirir. |
| `findings` | Yola ve başlangıç konumuna göre sıralı adaylar. |

## Bir bulgunun alanları

- `ruleId`, `ruleVersion` ve `category` tespiti yapan kuralı tanımlar.
- `path` tarama köküne göre yazılır ve `/` kullanır. `range.start` ve `range.end` birden başlayan `line` ve UTF-16 `column` değerleri içerir. Bitiş hariçtir. Dosya bulgusu ilk satırın başındaki boş aralığa işaret eder.
- `subject` yerel sembol adı veya dosya yoludur. `title`, `explanation`, `evidence`, `limitations` ve `suggestedAction` bulgunun nedenini ve nasıl inceleneceğini açıklar.
- `severity` inceleme önceliğini, `confidence` mevcut kanıtın gücünü belirtir. Şu anki değerler sırasıyla `info` veya `warning` ve `medium` veya `high` değerleridir.
- `fingerprint`, kural kimliği, kural sürümü, göreli yol ve konunun sıralı JSON dizisinden üretilir. Satır kayması kimliği değiştirmez. Dosyayı taşımak veya sembolü yeniden adlandırmak değiştirebilir. `id` kısa gösterimdir.
- `suppressed` bu sürümde daima `false` döner. Bastırma ayarları henüz uygulanmadı.

Graf yalnızca çekirdeğin `analyzeProject` işlevinden alınır. Harici bağımlılıklar ve çözülemeyen hedefler için `target` değeri `null` olur. `resolution` alanı bunları `external` ve `unresolved` olarak ayırır. Raporlar kaynak dosyalarının tam metnini içermez. Dosya yollarını ve sembol adlarını paylaşmadan önce gözden geçirin.

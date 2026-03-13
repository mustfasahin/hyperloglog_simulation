# HyperLogLog (HLL) 
### Büyük Veri Analitiği - Küme Büyüklüğü Tahmini (Cardinality Estimation)

Bu proje, bir veri kümesindeki eşsiz (benzersiz) elemanların sayısını, belleği minimum kullanarak ve O(1) düzeyinde işlemcilerle yaklaşık olarak tahmin etmeye yarayan **HyperLogLog (HLL)** veri yapısının **TypeScript** dilinde sıfırdan implementasyonunu içerir.

Hazır kütüphane kullanılmadan, algoritmanın tüm temel (Math/Bitwise vb.) operasyonları açık kaynak kodları temel alınarak matematiksel karşılıklarıyla oluşturulmuştur.

---

## 🚀 Proje Yapısı

*   `hyperloglog.ts`: HyperLogLog sınıfının yapısı ve algoritmanın test edilmesi için bir simülasyon fonksiyonu bulunur.

### Algoritmanın Ana Bileşenleri:

1.  **Yüksek Kaliteli Hash Fonksiyonu (`hash`):** 
    Gelen string (metin) verilerini 32-bit `FNV-1a` algoritmasıyla homojen bir şekilde sayısal hash değerine çevirir. Kova ve register değerleri bu hash üzerinden beslenir.
2.  **Kovalama - Bucketing (`M[j]`):** 
    Algoritma, 32 bitlik hash verisinin en üstteki (sol taraftaki) `b` adet bitini alır ve oluşan sayıyı (`j` indeksini) veriyi depolayacağı kova (bucket) olarak kabul eder. `m = 2^b` formülüyle toplam kova sayısı bulunur.
3.  **Ardışık Sıfır Sayımı (`getLeadingZerosWithinW`):** 
    Hash değerinin, kova indexinden geriye kalan `32 - b` bitlik bölümüne bakarak, soldan ilk `1` biti gelene kadarki ardışık sıfır (leading zeros) sayısına +1 ekleyerek kaydeder ($\rho$). Bu işlem HLL tahmini için eşsizliğin istatistiksel tespit taşıdır.  Çıkan değer kendi kovasında daha önceki "en yüksek" değerle güncellenerek tutulur ($M[j] = \max(M[j], \rho)$).
4.  **Tahmin ve Düzeltme Faktörleri (`estimate`):** 
    Kovalardaki değerler kullanılarak **Harmonik Ortalama** alınır ($E$). Verilerin azlığı (Small Range: %30 boş kova kaldığında vb. *Linear Counting* devrede) ve çokluğu (Large Range: 32 bitin dışına taşmayı engelleme vb.) gibi senaryolarda formülsel düzeltmelerle (Correction Factors) hesaplanan hata paylarındaki artış dengelenir.
5.  **Birleştirilebilirlik (`merge`):** 
    İki veya birden fazla **aynı $b$ değerine sahip** farklı HLL modelleri (Farklı makine ve sunuculardaki veri listesleri gibi) birbirleriyle (veri kaybı olmadan) birleşebilir. İki kova setinin değerlerinde `Math.max()` uygulanarak tek bir HLL nesnesi elde edilir.

---

## 📊 Teorik Analiz ve Matematiksel Hata Tahmini

Algolritmada yer tutan $b$ değeri (algoritmanın tahsis edeceği kova sayısını $m = 2^b$ belirler), tahmin edilen eşsiz eleman sayısındaki **hata miktarını oranlar**.

Matematiksel olarak teorik hata sınırı aşağıdaki formülle tahmin edilir: 
> **Tahmini Beklenen Standart Hata** $\approx \frac{1.04}{\sqrt{m}}$

Bu da gösterir ki **kova sayısı ($m$) ne kadar artarsa, simülasyonun hata oranı o kadar düşmektedir.** Verilen simülasyon bu hipotezi dört farklı $b$ değeriyle göstererek doğrulamayı hedefler.


## 🛠️ Nasıl Çalıştırılır?

Projenin test simulasyonunu bilgisayarınızda çalıştırmak için **Node.js** aracı ve (ön yüklemeli) **npx** (TypeScript execution: `tsx`) kullanabilirsiniz:

```bash
# Kurulum gerekmeden, kendi terminalinizden direkt çalıştırın:
npx tsx hyperloglog.ts
```

Çalıştırma sonuçlarında şöyle bir simülasyon gerçekleşir:
*   İki parçaya bölünmüş, içinde pek çok tekrar içeren bir "toplam 75,000 benzersiz data" seti beslenir.
*   Farklı $b$ konfigürasyonları ($b=8, 10, 12, 14$) için tahmini sonuçlar üretir.
*   Çıkan hata yüzdeleri vs teorik standart hata hesaplamaları konsolda karşılaştırılır.
*   Birleştirme (Merge) sürecinin sağlıklı çalışıp çalışmadığı son bir testle gösterilir.

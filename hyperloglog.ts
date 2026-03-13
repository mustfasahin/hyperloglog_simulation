class HyperLogLog {
    private b: number;
    private m: number;
    private M: number[];
    private alpha_m: number;

    constructor(b: number) {
        if (b < 4 || b > 16) {
            throw new Error("b değeri 4 ile 16 arasında olmalıdır.");
        }
        this.b = b;
        this.m = 1 << b; // 2^b kova sayısı
        this.M = new Array(this.m).fill(0); // Tüm kovalar başlangıçta 0 ardışık sıfıra sahip
        this.alpha_m = this.getAlpha(this.m);
    }

    // Beklenen hata oranını hesaplamak için kullanılan sabit (Wikipedia HyperLogLog tablosu)
    private getAlpha(m: number): number {
        if (m === 16) return 0.673;
        if (m === 32) return 0.697;
        if (m === 64) return 0.709;
        return 0.7213 / (1 + 1.079 / m);
    }

    // 1. Özellik: Hash Fonksiyonu (FNV-1a 32-bit Hash)
    // Öğeleri homojen bir şekilde sayılara dönüştürür.
    private hash(val: string): number {
        let h = 2166136261;
        for (let i = 0; i < val.length; i++) {
            h ^= val.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0; // İşaretsiz (unsigned) 32-bit sayıya çevir
    }

    // İlk 1 bitinin pozisyonunu (soldan itibaren) bulma (ardışık sıfırların sayımı)
    private getLeadingZerosWithinW(x: number, b: number): number {
        // Geriye kalan (32 - b) bitin üzerinde geziyoruz
        for (let i = 1; i <= 32 - b; i++) {
            const bitIndex = 32 - b - i;
            if ((x >>> bitIndex) & 1) {
                return i;
            }
        }
        return 32 - b + 1; // Tamamı sıfırsa
    }

    // Kümeye öğe ekleme işlemi
    public add(val: string): void {
        const x = this.hash(val);
        
        // 2. Özellik: Kovalama (Bucketing)
        // İlk b biti alıp kova indeksini (j) oluşturuyoruz.
        const j = x >>> (32 - this.b); 
        
        // 3. Özellik: Sıfır Sayımı (Register güncellemesi)
        // Geriye kalan kısımdaki soldan sıfır sayısını (+1) buluyoruz
        const rho = this.getLeadingZerosWithinW(x, this.b);
        
        // Mevcut register değerini kaydettiğimiz maksimum değerle güncelliyoruz (Harmonik ortalama için büyük değerler önemli)
        this.M[j] = Math.max(this.M[j], rho);
    }

    // 4. Özellik: Eşsiz Eleman Sayısı Tahmini ve Düzeltmeler (Correction Factors)
    public estimate(): number {
        let sum = 0;
        let V = 0; // Değeri tam olarak 0 kalan boş kova sayısı
        
        for (let i = 0; i < this.m; i++) {
            sum += Math.pow(2, -this.M[i]);
            if (this.M[i] === 0) V++;
        }
        
        // Harmonik ortalama formülü ile ham tahmin (E)
        let E = this.alpha_m * this.m * this.m / sum;

        // Küçük veri setleri (Small Range) için düzeltme faktörü
        if (E <= 2.5 * this.m) {
            if (V > 0) {
                E = this.m * Math.log(this.m / V); // Doğrusal (Linear) Sayım Formülü
            }
        } 
        // Çok büyük veri setleri (Large Range) için düzeltme faktörü (32 bit sınırı yaklaştığında)
        else if (E > (1 / 30) * Math.pow(2, 32)) {
            E = -Math.pow(2, 32) * Math.log(1 - E / Math.pow(2, 32));
        }

        return E;
    }

    // 5. Özellik: Birleştirilebilirlik (Veri kayıpsız birleştirme)
    public merge(other: HyperLogLog): HyperLogLog {
        if (this.b !== other.b) {
            throw new Error("Birleştirme hatası: HLL nesneleri farklı 'b' değerlerine sahip.");
        }
        const merged = new HyperLogLog(this.b);
        for (let i = 0; i < this.m; i++) {
            // İki kümedeki en büyük ardışık sıfır değerleri (register) alınır
            merged.M[i] = Math.max(this.M[i], other.M[i]);
        }
        return merged;
    }
}

// ----------------------
// TEORİK ANALİZ VE SİMÜLASYON
// ----------------------
function runSimulation() {
    console.log("====================================================");
    console.log("HyperLogLog (HLL) Kardinalite Simülasyonu Başlıyor")
    console.log("====================================================\n");

    const exactUniqueCount = 75000;
    
    // Veri setini oluşturuyoruz (İçinde tekrarlı kayıtlar da olacak)
    const dataStream1: string[] = [];
    const dataStream2: string[] = [];
    
    // 0'dan 37500'e kadar elemanlar stream1'e
    for (let i = 0; i < exactUniqueCount / 2; i++) {
        dataStream1.push("user_id_" + i);
        if (i % 4 === 0) dataStream1.push("user_id_" + i); // Sahte Tekrar Ekleme
    }
    
    // 37500'den 75000'e kadar elemanlar stream2'ye
    for (let i = exactUniqueCount / 2; i < exactUniqueCount; i++) {
        dataStream2.push("user_id_" + i);
        if (i % 3 === 0) dataStream2.push("user_id_" + i); // Sahte Tekrar Ekleme
    }

    console.log(`Gerçek (Eşsiz) Öğe Sayısı: ${exactUniqueCount}`);
    console.log(`İlk Stream Boyutu (Tekrarlılarla): ${dataStream1.length}`);
    console.log(`İkinci Stream Boyutu (Tekrarlılarla): ${dataStream2.length}`);
    console.log("-".repeat(52));

    // Teorik analiz kısmı: b değerinin artırılmasının hataya etkisi
    const bValues = [8, 10, 12, 14];
    
    for (const b of bValues) {
        const hll = new HyperLogLog(b);
        const m = Math.pow(2, b); // Kova sayısı
        
        // Veriyi algoritmadan geçir
        for (const item of dataStream1) hll.add(item);
        for (const item of dataStream2) hll.add(item);
        
        const estimate = hll.estimate();
        const error = Math.abs(estimate - exactUniqueCount) / exactUniqueCount * 100;
        const theoreticalError = (1.04 / Math.sqrt(m)) * 100;
        
        console.log(`b = ${b} (Kova Sayısı m = ${m})`);
        console.log(`Tahminim: ${Math.round(estimate)}`);
        console.log(`Gerçekleşen Hata: %${error.toFixed(2)}`);
        console.log(`Teorik Beklenen Std. Hata: ~%${theoreticalError.toFixed(2)}`);
        console.log("-".repeat(52));
    }
    
    // Merge (Birleştirme) Özelliği Testi (b = 12 için)
    console.log("\n[ Birleştirme (Merge) Özelliği Testi (b = 12 için) ]");
    const hll1 = new HyperLogLog(12);
    const hll2 = new HyperLogLog(12);
    
    for (const item of dataStream1) hll1.add(item);
    for (const item of dataStream2) hll2.add(item);
    
    // Kayıpsız olarak bağımsız kovalardan yeni bir HLL yaratılması
    const mergedHll = hll1.merge(hll2);
    const mergedEstimate = mergedHll.estimate();
    const mergedError = Math.abs(mergedEstimate - exactUniqueCount) / exactUniqueCount * 100;
    
    console.log(`>> HLL 1 (İlk Veri Seti - Kısmi) Tahmini:    ${Math.round(hll1.estimate())}`);
    console.log(`>> HLL 2 (İkinci Veri Seti - Kısmi) Tahmini: ${Math.round(hll2.estimate())}`);
    console.log(`>> HLL 1 + HLL 2 Birleştirilmiş Tahmin:      ${Math.round(mergedEstimate)}`);
    console.log(`Birleştirilmiş Eşsizlik Hatası:              %${mergedError.toFixed(2)}`);
    console.log("====================================================\n");
}

runSimulation();

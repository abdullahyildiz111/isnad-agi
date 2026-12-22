// İsnad Ağı: Sahîh-i Müslim'in râvîleri ve hoca talebe bağları.
// raviler.csv ve baglar.csv dosyalarını Neo4j'nin "import" klasörüne koyup çalıştırın.
// MERGE kullanıldığı için ikinci kez çalıştırmak kayıtları çoğaltmaz.
CREATE CONSTRAINT ravi_kimligi IF NOT EXISTS FOR (r:Ravi) REQUIRE r.id IS UNIQUE;

LOAD CSV WITH HEADERS FROM 'file:///raviler.csv' AS s
MERGE (r:Ravi {id: s.id})
SET r.ad = s.ad, r.kisa_ad = s.kisa_ad, r.turkce_ad = s.turkce_ad, r.sahabilik = s.sahabilik, r.hukum = s.hukum, r.tabaka = s.tabaka, r.vefat = s.vefat,
    r.takrib_no = s.takrib_no, r.takrib_sayfa = toInteger(s.takrib_sayfa),
    r.tehzib_no = s.tehzib_no, r.tehzib_cilt = toInteger(s.tehzib_cilt), r.tehzib_sayfa = toInteger(s.tehzib_sayfa),
    r.rivayet_sayisi = toInteger(s.rivayet_sayisi);

LOAD CSV WITH HEADERS FROM 'file:///baglar.csv' AS s
MATCH (t:Ravi {id: s.talebe}), (h:Ravi {id: s.hoca})
MERGE (t)-[b:HOCASI]->(h)
SET b.rivayet_sayisi = toInteger(s.rivayet_sayisi), b.rivayetler = split(replace(s.rivayetler, '#', ''), ' '), b.deliller = s.deliller;

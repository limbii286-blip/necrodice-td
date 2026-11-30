# Necrodice: Bastion (`necrodice-td`)

Necrodice evreninde geçen, gotik karanlık fantezi temalı, klasik sabit yollu bir **Tower Defense** oyunu.

## Özellikler
- **Kızıl Vadi (Sabit Yollu Harita):** 11 stratejik kule yuvası, 15 artan dalga ve 3 Necrodice Boss'u (*Kurt Adam*, *Vampir Lordu*, *Lanetli Kral*).
- **6 Eşsiz Kahraman Kulesi:** *Demir Cellat*, *Veba Doktoru*, *Buzul Devi*, *Gölge Simyacısı*, *Nekromanser* ve *Kızıl Kahin* (her biri 3 seviye + hedef önceliği seçimi).
- **D20 Kader Zarı:** Her 3 dalgada bir (3, 6, 9, 12, 15) 3D D20 atılır ve o dalgaya özel lütuf veya lanet belirlenir.
- **4 Joker Büyü Kartı:** *Kan Meteoru*, *Buzul Mührü*, *Kahin Hızlandırması* ve *Ölüm Zarı*.

## Yerel Çalıştırma
ES Modülleri kullanıldığı için statik bir HTTP sunucusu ile çalıştırın:

```bash
python3 -m http.server 8787
```

Ardından tarayıcıda `http://127.0.0.1:8787` adresini açın.

## GitHub'a Yükleme & GitHub Pages
```bash
git remote add origin https://github.com/limbii286-blip/necrodice-td.git
git push -u origin main
```
Ardından GitHub repo ayarlarından **Settings → Pages → Source: `main` / `(root)`** seçerek yayınlayabilirsiniz.

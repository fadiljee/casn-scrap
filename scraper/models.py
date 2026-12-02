from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any

VALID_JENJANG = {"SMA/SMK", "D1", "D2", "D3", "D4", "S1", "Profesi", "S2"}
VALID_JENIS_FORMASI = {
    "umum",
    "cumlaude",
    "diaspora",
    "disabilitas",
    "putra_putri_daerah",
    "kalimantan",
}
VALID_GENDER = {"semua", "L", "P"}


@dataclass
class FormasiIndexItem:
    id: str
    instansi: str
    instansi_slug: str
    unit_kerja: str
    jabatan: str
    jenis_formasi: str
    lokasi_provinsi: str
    lokasi_detail: str
    jenjang: list[str]
    prodi_kanonik: list[str]
    kuota: int
    pelamar: int | None
    submit: int | None
    gaji_min_juta: float | None
    gaji_max_juta: float | None
    tenggat_tutup: str
    updated_at: str

    def validate(self) -> None:
        if not self.id.strip():
            raise ValueError("id formasi wajib diisi")
        if self.kuota <= 0:
            raise ValueError(f"kuota harus > 0 untuk {self.id}")
        if self.jenis_formasi not in VALID_JENIS_FORMASI:
            raise ValueError(f"jenis_formasi tidak valid: {self.jenis_formasi}")
        for j in self.jenjang:
            if j not in VALID_JENJANG:
                raise ValueError(f"jenjang tidak valid: {j}")
        if self.pelamar is not None and self.pelamar < 0:
            raise ValueError(f"pelamar tidak boleh negatif untuk {self.id}")
        if self.submit is not None and self.submit < 0:
            raise ValueError(f"submit tidak boleh negatif untuk {self.id}")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        return asdict(self)


@dataclass
class FormasiDetail:
    id: str
    instansi: str
    instansi_slug: str
    prodi_mentah: list[str]
    prodi_kanonik: list[str]
    akreditasi_min: str | None
    ipk_min: float | None
    usia_min: int
    usia_max: int
    gender_khusus: str = "semua"
    domisili_wajib: list[str] = field(default_factory=list)
    sertifikasi_wajib: list[str] = field(default_factory=list)
    skb_tes_khusus: bool = False
    syarat_khusus_text: str = ""
    perlu_dicek_otomatis: bool = False
    alasan_perlu_dicek: list[str] = field(default_factory=list)
    url_sscasn: str = "https://sscasn.bkn.go.id/daftar-formasi"
    url_pengumuman: str = ""
    updated_at: str = ""

    def validate(self) -> None:
        if self.usia_min < 17 or self.usia_max > 60 or self.usia_min > self.usia_max:
            raise ValueError(f"rentang usia tidak valid pada {self.id}: {self.usia_min}-{self.usia_max}")
        if self.gender_khusus not in VALID_GENDER:
            raise ValueError(f"gender_khusus tidak valid pada {self.id}: {self.gender_khusus}")
        if self.ipk_min is not None and not (0.0 <= self.ipk_min <= 4.0):
            raise ValueError(f"ipk_min di luar 0-4 pada {self.id}: {self.ipk_min}")

    def to_dict(self) -> dict[str, Any]:
        self.validate()
        return asdict(self)

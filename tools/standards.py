"""重建国家中药饮片炮制规范目录索引。仅访问两张药监局公开表，不下载标准正文。"""
import argparse
import json
import re
from collections import Counter
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import ProxyHandler, build_opener

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data/standards.json"
BASE = "https://mpa.jl.gov.cn/zxfw_84842/gsgg/ypzcgsgg/202607/"
# 批次按公开表标题记录，code 是批件号，date 照录实施日期，不按批准日期推算。
SOURCES = [
    ("2025年", BASE + "t20260727_9670879.html", 46),
    ("2026年第1批", BASE + "t20260727_9670881.html", 21),
]
# 只做药名索引。按既有药材条目的饮片名称逐项对应，不自动去除炮制前缀。
# 个别转录版本缺少“燀”字。两条对应关系另核《重庆市中药饮片炮制规范及标准》
# PDF 第192、319页，仅用于辨认饮片名称，不以此代替国家炮制规范。
# https://yaojianju.cq.gov.cn/zwgk_n2104/zfxxgkml/zcwjn2104/qtwjn2104/202204/P020220424552289378125.pdf
EXTERNAL_CHECKS = {"燀苦杏仁", "燀桃仁"}
LINKS = {
    "醋五味子": "五味子", "焦山楂": "山楂", "炒山楂": "山楂",
    "盐车前子": "车前子", "酒女贞子": "女贞子", "炒决明子": "决明子",
    "炒九香虫": "九香虫", "炒牛蒡子": "牛蒡子", "炒白扁豆": "白扁豆",
    "蜜款冬花": "款冬花", "炒酸枣仁": "酸枣仁", "山萸肉": "山茱萸",
    "益智仁": "益智", "金樱子肉": "金樱子", "盐续断": "续断",
    "生地黄": "地黄", "茜草炭": "茜草", "炒芥子": "芥子",
    "焦稻芽": "稻芽", "炒苦杏仁": "苦杏仁", "燀苦杏仁": "苦杏仁",
    "炒葶苈子": "葶苈子", "燀桃仁": "桃仁", "炒桃仁": "桃仁", "麸炒苍术": "苍术"
}


class Table(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = []
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        elif tag in ("td", "th"):
            self.cell = []

    def handle_data(self, text):
        if self.cell is not None:
            self.cell.append(text)

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.row.append("".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr":
            self.rows.append(self.row)


def load_table(batch, url, expected, herbs):
    with build_opener(ProxyHandler({})).open(url, timeout=20) as response:
        raw = response.read(1_000_001)
    if len(raw) > 1_000_000:
        raise ValueError("超出小型目录页面限额")
    html = raw.decode("utf-8")
    if batch + "国家中药饮片炮制规范品种目录" not in html:
        raise ValueError("标题不符，请检查来源")
    table = Table()
    table.feed(html)
    start = next(i for i, row in enumerate(table.rows) if "药品通用名" in row and "批件号" in row)
    heading = table.rows[start]
    records = []
    for row in table.rows[start + 1:]:
        if not row or not row[0].isdigit():
            continue
        if len(row) != len(heading) or int(row[0]) != len(records) + 1:
            raise ValueError(f"{batch}行号或列数异常 {row}")
        fields = dict(zip(heading, row))
        code, name = fields["批件号"], fields["药品通用名"]
        if not re.fullmatch(r"ZGB\d{4}-\d+", code) or not re.fullmatch(r"[\u3400-\u9fff]+", name):
            raise ValueError(f"批件号或品名异常 {row}")
        effective = datetime.strptime(fields["实施日期"].replace("/", "-"), "%Y-%m-%d").date()
        herb = name if name in herbs else LINKS.get(name, "")
        if herb and herb not in herbs:
            raise ValueError(f"未收录药名 {herb}")
        records.append(dict(name=name, herb=herb, code=code, date=effective.isoformat(), batch=batch, url=url))
    if len(records) != expected:
        raise ValueError(f"{batch}收录数有变，请核对 {len(records)}")
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="对照本地索引，不写文件")
    parser.add_argument("--monographs", type=Path, help="选填本地药典 2025 JSON-LD 路径，用于复查饮片名称")
    args = parser.parse_args()
    herbs = {h["name"]: h["no"] for h in json.loads((ROOT / "data/herbs.json").read_text("utf-8")) if h["no"]}
    rows = [r for s in SOURCES for r in load_table(*s, herbs)]
    if len(set(r["code"] for r in rows)) != len(rows):
        raise ValueError("批件号重复")
    if args.monographs:
        items = json.loads(args.monographs.read_text("utf-8"))["@graph"]
        by_id = {m["@id"].split("/")[-1]: m for m in items if "/monographs/" in m["@id"]}
        for child, parent in LINKS.items():
            m = by_id[str(herbs[parent])]
            if m["prefLabel"]["zh"] != parent:
                raise ValueError(f"药材编号不符 {parent}")
            if child not in EXTERNAL_CHECKS and child not in "".join(s["text"] for s in m["sections"]):
                raise ValueError(f"请复核品名关联 {child} {parent}")
    if args.check:
        if rows != json.loads(OUTPUT.read_text("utf-8")):
            raise ValueError("目录与本地索引有差异")
    else:
        OUTPUT.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(rows), "项，关联药名", len({r['herb'] for r in rows if r['herb']}), "个")
    print("无关联", [r["name"] for r in rows if not r["herb"]])
    print("按目录实施日统计", dict(Counter(r["date"] for r in rows)))
    print("按本机日期", date.today(), "未到实施日", sum(r["date"] > date.today().isoformat() for r in rows))


if __name__ == "__main__":
    main()

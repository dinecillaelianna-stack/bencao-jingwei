"""从与 seed.mjs 相同的本地快照生成药材文献索引。只选可回到原条目核对的词。"""
from pathlib import Path
import hashlib
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
SNAPSHOT = "5de143e7737bf38a088b83da740709dc00cd081a"


def field(doc, key):
    return next((s["text"].strip() for s in doc["sections"] if s["name"] == key), "")


# 少数不符合“某科某物的某部位”的条目。按锁定快照逐条划分基原和部位/形态。
# 这些摘要仅限下述快照，原条的开头未提供来源时留空。
SPECIAL = {
    "人工牛黄": ("牛胆粉、胆酸、猪去氧胆酸等", "加工品"),
    "体外培育牛黄": ("牛科动物牛的新鲜胆汁等", "以胆汁为母液的制品"),
    "虫白蜡": ("蜡蚧科昆虫白蜡蚧（白蜡虫）", "雄虫分泌的蜡"),
    "僵蚕": ("蚕蛾科昆虫家蚕", "感染白僵菌致死的幼虫干燥体"),
    "血竭": ("棕榈科植物麒麟竭", "果实渗出的树脂加工品"),
    "苏合香": ("金缕梅科植物苏合香树", "树干渗出的香树脂加工品"),
    "乳香": ("橄榄科植物乳香树及同属植物", "树皮渗出的树脂"),
    "冬虫夏草": ("线虫草科真菌冬虫夏草菌及蝙蝠蛾科昆虫幼虫", "子座和幼虫尸体的干燥复合体"),
    "石斛": ("兰科植物金钗石斛、霍山石斛、鼓槌石斛或流苏石斛的栽培品及其同属植物近似种", "新鲜或干燥茎"),
    "海马": ("海龙科动物克氏海马、刺海马、库达海马、三斑海马或小海马（海蛆）", "干燥体"),
    "芦荟": ("百合科植物库拉索芦荟、好望角芦荟或其他同属近缘植物", "叶汁浓缩干燥物"),
    "沉香": ("瑞香科植物白木香", "含树脂的木材"),
    "天竺黄": ("禾本科植物青皮竹或华思劳竹等", "秆内分泌液干燥后的块状物"),
    "天然冰片": ("樟科植物樟", "新鲜枝叶提取加工品"),
    "茯苓皮": ("多孔菌科真菌茯苓", "菌核的干燥外皮"),
    "哈蟆油": ("蛙科动物东北林蛙", "雌蛙的输卵管"),
    "檀香": ("檀香科植物檀香", "树干的干燥心材"),
    "降香": ("豆科植物降香檀", "树干和根的干燥心材"),
    "五倍子": ("漆树科植物盐肤木、青麸杨或红麸杨", "叶上的虫瘿"),
    "艾片": ("菊科植物艾纳香", "新鲜叶提取加工的结晶"),
    "猪胆粉": ("猪科动物猪", "胆汁干燥品"),
    "血余炭": ("人发", "炭化物"),
    "红参": ("五加科植物人参栽培品", "蒸制后的干燥根和根茎"),
    "蛇蜕": ("游蛇科动物黑眉锦蛇、王锦蛇或乌梢蛇等", "蜕下的干燥表皮膜"),
    "珍珠": ("珍珠贝科动物合浦珠母贝、蚌科动物三角帆蚌或褶纹冠蚌等双壳类动物", "受刺激形成的珍珠"),
    "麝香": ("鹿科动物林麝、马麝或原麝", "成熟雄体香囊中的干燥分泌物"),
    "鹿角": ("鹿科动物马鹿或梅花鹿", "已骨化的角或锯茸后翌年春季脱落的角基"),
    "鹿角胶": ("鹿角", "固体胶"),
    "鹿角霜": ("鹿角", "去胶质的角块"),
    "龟甲胶": ("龟甲", "固体胶"),
    "阿胶": ("马科动物驴", "干燥皮或鲜皮加工制成的固体胶"),
    "蜂胶": ("蜜蜂科昆虫西方蜜蜂工蜂", "植物树脂与腺体分泌物等形成的固体胶状物"),
    "蜂蜡": ("蜜蜂科昆虫东方蜜蜂或西方蜜蜂", "分泌的蜡"),
    "蜂蜜": ("蜜蜂科昆虫东方蜜蜂或西方蜜蜂", "所酿的蜜"),
    "白矾": ("硫酸盐类矿物明矾石族明矾石", "提炼加工品"),
    "玄明粉": ("芒硝", "风化干燥品"),
    "滑石粉": ("滑石", "净制粉碎品"),
    "芒硝": ("硫酸盐类矿物芒硝族芒硝", "精制结晶体"),
    "胆南星": ("制天南星或生天南星与牛、羊或猪胆汁", "加工品"),
    "西瓜霜": ("葫芦科植物西瓜与皮硝", "成熟新鲜果实与皮硝的加工品"),
    "淡豆豉": ("豆科植物大豆", "干燥成熟种子（黑豆）的发酵加工品"),
}


def identity(doc, name):
    opening = field(doc, "opening")
    if not opening:
        return "", ""
    if name in SPECIAL:
        return SPECIAL[name]
    line = re.sub(r"^本品系[^。]+习用药材。", "", opening).strip().split("。")[0]
    # 拉丁学名里的全角逗号不属于中文分句。
    line = re.sub(r"(?<=[A-Za-z.])，(?=\s*[A-Za-z])", "", line)
    line = re.sub(r"^(本品)?为", "", line)
    line = re.sub(r"[^\u3400-\u9fff、]", "", line.split("，")[0])
    origin, _, part = line.partition("的")
    return origin, part


# 只索引炮制栏首段直接出现的术语，不生成操作步骤或摘要剂量。
TECHNIQUES = re.compile(
    r"切寸段|制霜法|除去椒目|砸成小块|劈成片|碾成粗粉|除去杂石|除去硬梗|除去果壳|"
    r"除去梗、叶|砸成碎块|切成小块|揉碎结块|过筛|切成寸段|黑顺片|白附片|"
    r"蜜炙|醋炙|盐炙|酒炙|酒炖|酒蒸|清炒|麸炒|炒炭|砂烫|油炙|煅淬|明煅|水飞|"
    r"煨法|炒法|蒸法|炖法|煮法|煅法|炒黄|炒焦|炒制|研粉|粉碎|切[薄厚]片|切[丝段块片碎]|"
    r"切[短小]段|切斜片|捣碎|打碎|压碎|砸碎|碾碎|碾粉|敲碎|捣成碎块|"
    r"除去杂质|洗净|去皮|去核|净制|除去残茎|润透|浸泡|闷润|晒干|晾干|干燥"
)


def processing(doc, name):
    first = re.split(r"\n|【", field(doc, "炮制"))[0]
    # 区分生品、特定炮制品。按字序显示索引词，不暗示操作顺序。
    terms = set(TECHNIQUES.findall(first))
    if not terms:
        return ""
    name_tag = next((p + name for p in ("生", "醋", "酒制") if first.startswith(p + name)), "")
    return (name_tag + " · " if name_tag else "") + "、".join(sorted(terms))


def indications(doc, name):
    # 仅取首个品种/炮制形态的首条主治，保留外用等限定，不把后续饮片并入主条。
    s = field(doc, "功能与主治").split("中医：")[-1].strip()
    m = re.search(r"(外治用于|外用治|外用于|外治|用于)([^。；\n]+)", s)
    if not m:
        return []
    prefix = ""
    if m[1].startswith("外") or name == "巴豆":
        prefix = "外用·"
    elif name == "地黄":
        prefix = "鲜地黄·"
    return [prefix + v.strip() for v in m[2].split("，") if v.strip()][:6]


def extract(herb, doc):
    no, name, title = herb["no"], herb["name"], herb["title"]
    if (doc["@id"] != f"https://www.openphar.org/data/chp/monographs/{no}"
            or doc["edition"] != "ChP-2025" or doc["prefLabel"]["zh"] != title
            or name != title.split("（")[0]
            or herb["source"] != f"https://www.openphar.org/pharmacopoeia/chp/monographs/{no}/"):
        raise ValueError(f"来源、品名或版本不符 {no} {name}")
    origin, part = identity(doc, name)
    return {
        "name": name, "origin": origin, "part": part,
        "processing": processing(doc, name), "indications": indications(doc, name),
        "caution": " ".join(filter(None, (field(doc, "注意"), field(doc, "禁忌")))),
        "source": herb["source"],
    }


def main():
    snapshot = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent / "work/chp-2025.jsonld"
    raw = snapshot.read_bytes()
    if hashlib.sha1(f"blob {len(raw)}\0".encode() + raw).hexdigest() != SNAPSHOT:
        raise ValueError("快照与 seed.mjs 不一致，需重新核对提取器")
    docs = {int(d["@id"].split("/")[-1]): d for d in json.loads(raw)["@graph"]}
    herbs = [h for h in json.loads((DATA / "herbs.json").read_bytes()) if h["no"]]
    if len(herbs) != 616 or {h["no"] for h in herbs} != set(range(1, 617)):
        raise ValueError("药典单列品名范围改变，请先检查目录")
    rows = [extract(h, docs[h["no"]]) for h in herbs]
    out = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in rows)
    (DATA / "profiles.json").write_bytes(("[\n" + out + "\n]\n").encode("utf-8"))
    print({k: sum(bool(r[k]) for r in rows) for k in rows[0]})


if __name__ == "__main__":
    main()

"""Rebuild the first-catalogue symptom index from an official HTML copy.

python tools/patterns.py --check
python tools/patterns.py --html <saved-source-page.html>
Only the source column is read for keywords. No symptoms or pulses are inferred.
"""
import argparse
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote
from urllib.request import ProxyHandler, Request, build_opener

BASE = Path(__file__).resolve().parent.parent
URL = "https://zyj.beijing.gov.cn/sy/wxxw/201912/t20191219_1320497.html"


class Catalogue(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = []
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        if tag == "td":
            self.cell = []

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag == "td" and self.cell is not None:
            self.row.append(re.sub(r"\s+", "", "".join(self.cell)))
            self.cell = None
        if tag == "tr" and self.row and self.row[0].isdigit():
            self.rows.append(self.row[:3])


def get_rows(path):
    if path:
        html = path.read_text(encoding="utf-8-sig")
    else:
        req = Request(URL, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"})
        with build_opener(ProxyHandler({})).open(req, timeout=20) as response:
            html = response.read(1_000_000).decode("utf-8-sig")
    parser = Catalogue()
    parser.feed(html)
    parser.close()
    if [row[0] for row in parser.rows] != list(map(str, range(1, 101))):
        raise ValueError("目录缺项或结构已改变")
    return parser.rows

# 只摘录原文的检索关键词，不按病名推测脉象。每项为方名和一个或多个片段。
# | 前是展示标签，/ 后是脉象。带圈序号按原文校验，其余标签为编者所加。
# 第 7、10、13 项不摘录其他方、鉴别段的症状或脉象。第 53 项“肾脉”留待复核。
# 第 60 项“若大便溏泄者，乃非所宜”是排除条件，不作正向检索词。
KEYS = {
    1: ("桃核承气汤", "太阳病不解 热结膀胱 其人如狂 外解已 但少腹急结"),
    2: ("旋覆代赭汤", "解后 心下痞鞕 噫气不除"),
    3: ("竹叶石膏汤", "伤寒解后 虚羸少气 气逆欲吐"),
    4: ("麻黄汤", "条文①|太阳病 头痛 发热 身疼 腰痛 骨节疼痛 恶风 无汗而喘",
                  "条文②|太阳病 无汗 发热 身疼痛 八九日不解 表证仍在 / 脉浮紧",
                  "条文③|荣卫俱病 骨节烦疼 / 脉浮而紧"),
    5: ("吴茱萸汤", "条文①|食谷欲呕",
                    "条文②|干呕 吐涎沫 头痛"),
    6: ("芍药甘草汤", "原文起始|伤寒 自汗出 小便数 心烦 微恶寒 脚挛急 / 脉浮",
                      "后文条件|若厥愈足温"),
    7: ("半夏泻心汤", "但满而不痛 此为痞"),
    8: ("真武汤", "条文①|太阳病发汗 汗出不解 仍发热 心下悸 头眩 身瞤动 振振欲擗地",
                  "条文②|少阴病 腹痛 小便不利 四肢沉重疼痛 自下利 或咳 或小便利 或下利 或呕"),
    9: ("猪苓汤", "条文①|发热 渴欲饮水 小便不利 / 脉浮",
                  "条文②|少阴病 下利六七日 咳而呕渴 心烦不得眠"),
    10: ("小承气汤", "条文①|若腹大满不通",
                     "条文②|下利谵语 有燥屎",
                     "条文③|若不大便六七日 恐有燥屎"),
    11: ("甘草泻心汤", "下利日数十行 谷不化 腹中雷鸣 心下痞鞕而满 干呕 心烦不得安"),
    12: ("黄连汤", "胸中有热 腹中痛 欲呕吐"),
    13: ("当归四逆汤", "条文①|手足厥寒 / 脉细欲绝",
                       "条文②|因尔肠鸣 / 设脉浮革"),
    14: ("附子汤", "少阴病 得之一二日 口中和 其背恶寒"),
    15: ("桂枝芍药知母汤", "诸肢节疼痛 脚肿如脱 头眩 短气 温温欲吐"),
    16: ("黄芪桂枝五物汤", "血痹 身体不仁 / 寸口关上微 尺中小紧"),
    17: ("半夏厚朴汤", "妇人咽中如有炙脔"),
    18: ("瓜蒌薤白半夏汤", "胸痹 不得卧 心痛彻背"),
    19: ("苓桂术甘汤", "条文①|心下有痰饮 胸胁支满 目眩",
                       "条文②|短气有微饮"),
    20: ("泽泻汤", "心下有支饮 冒眩"),
    21: ("百合地黄汤", "百合病 病形如初"),
    22: ("枳实薤白桂枝汤", "胸痹 心中痞 胸满 胁下逆抢心"),
    23: ("大建中汤", "心胸中大寒痛 呕不能饮食 腹中寒 上下痛而不可触近"),
    24: ("橘皮竹茹汤", "哕逆"),
    25: ("麦门冬汤", "大逆上气 咽喉不利"),
    26: ("甘姜苓术汤", "身体重 腰中冷 反不渴 小便自利 饮食如故 腰以下冷痛"),
    27: ("厚朴七物汤", "腹满 发热十日 饮食如故 / 脉浮而数"),
    28: ("厚朴麻黄汤", "咳 / 脉浮"),
    29: ("当归建中汤", "产后虚羸不足 腹中疾痛不止 吸吸少气 或若小腹拘急挛痛引腰背 不能饮食"),
    30: ("温脾汤", "下久赤白 霍乱 脾胃冷 实不消"),
    31: ("温胆汤", "大病后 虚烦不得眠"),
    32: ("小续命汤", "卒中风 身体缓急 口目不正 舌强不能语 神情闷乱"),
    33: ("开心散", "好忘"),
    34: ("槐花散", "肠风脏毒"),
    35: ("竹茹汤", "胃热呕吐"),
    36: ("辛夷散", "肺虚 鼻内壅塞 涕出不已 或气息不通 或不闻香臭"),
    37: ("当归饮子", "心血凝滞 内蕴风热 遍身疮疥 或肿或痒 或脓水浸淫"),
    38: ("实脾散", "阴水"),
    39: ("温经汤", "经道不通 绕脐寒疝痛彻 / 脉沉紧"),
    40: ("泻白散", "小儿肺盛 气急喘嗽"),
    41: ("清心莲子饮", "片段一|时常烦躁 小便白浊 或有沙膜 夜梦走泄 遗沥涩痛",
                       "片段二|或因酒色过度 口舌干燥 睡卧不安 四肢倦怠",
                       "片段三|病后气不收敛 五心烦热"),
    42: ("甘露饮", "片段一|胃中客热 齿龈肿烂 赤目肿痛 口舌生疮 咽喉肿痛",
                   "片段二|脾胃受湿 瘀热在里 身面皆黄 胸满气短 小便黄涩"),
    43: ("华盖散", "咳嗽上气 胸膈烦满 项背拘急 声重鼻塞 头昏目眩"),
    44: ("三痹汤", "血气凝滞 手足拘挛 风痹 气痹"),
    45: ("升阳益胃汤", "怠惰嗜卧 体重节痛 口苦舌干 食无味 大便不调 小便频数 食不消"),
    46: ("清胃散", "因服补胃热药 上下牙疼痛 满面发热 喜寒恶热"),
    47: ("当归六黄汤", "盗汗"),
    48: ("圣愈汤", "诸恶疮 血出多 心烦不安 不得睡眠"),
    49: ("乌药汤", "妇人血海疼痛"),
    50: ("羌活胜湿汤", "肩背痛不可回顾 脊痛项强 腰似折"),
    51: ("当归补血汤", "肌热 燥热 困渴引饮 目赤面红 昼夜不息 / 脉洪大而虚 重按全无"),
    52: ("厚朴温中汤", "脾胃虚寒 心腹胀满 秋冬客寒犯胃 时作疼痛"),
    53: ("地黄饮子", "喑痱证 舌喑不能言 二足废不为用 舌不仁"),
    54: ("大秦艽汤", "中风 外无六经之形证 内无便溺之阻格 手足不能运动 舌强不能言语"),
    55: ("三化汤", "中风 内有便溺之阻格"),
    56: ("清金化痰汤", "咽喉干痛 面赤 鼻出热气 痰嗽而难出 色黄且浓 或带血丝 或出腥臭"),
    57: ("桑白皮汤", "肺气有余 火炎痰盛作喘"),
    58: ("金水六君煎", "肺肾虚寒 水泛为痰 或年迈阴虚 血气不足 外受风寒 咳嗽呕恶 多痰喘急"),
    59: ("暖肝煎", "肝肾阴寒 小腹疼痛 疝气"),
    60: ("玉女煎", "水亏火盛 烦热干渴 头痛牙疼 失血 / 六脉浮洪滑大"),
    61: ("保阴煎", "带浊遗淋 色赤带血 便血不止 血崩血淋 或经期太早 / 脉滑多热"),
    62: ("化肝煎", "怒气伤肝 气逆动火 烦热胁痛 胀满动血"),
    63: ("济川煎", "病涉虚损 大便闭结不通"),
    64: ("固阴煎", "阴虚滑泄 带浊淋遗 经水因虚不固"),
    65: ("托里消毒散", "痈疽已成不得内消"),
    66: ("清上蠲痛汤", "头痛"),
    67: ("清肺汤", "咳嗽 上焦痰盛"),
    68: ("养胃汤", "外感风寒 内伤生冷 憎寒壮热 头目昏疼 夹食停痰"),
    69: ("清骨散", "骨蒸劳热"),
    70: ("石决明散", "眼昏暗 头目不利"),
    71: ("保元汤", "元气虚弱 精神倦怠 肌肉柔慢 饮食少进 面青㿠白"),
    72: ("达原饮", "初起|瘟疫初起 先憎寒而后发热",
                   "初起二三日|昼夜发热 日晡益甚 头疼身痛 / 脉不浮不沉而数"),
    73: ("升陷汤", "胸中大气下陷 气短不足以息"),
    74: ("三甲复脉汤", "条文①|下焦温病 热深厥甚 心中憺憺大动 甚则心中痛 / 脉细促",
                       "条文②|燥久伤及肝肾之阴 上盛下虚 昼凉夜热 或干咳 或不咳 甚则痉厥"),
    75: ("沙参麦冬汤", "燥伤肺胃阴分 或热或咳"),
    76: ("新加香薷饮", "手太阴暑温 如上条证 但汗不出"),
    77: ("桑杏汤", "秋感燥气 伤手太阴气分 / 右脉数大"),
    78: ("益胃汤", "阳明温病 下后汗出"),
    79: ("蠲痹汤", "风、寒、湿三气 合而成痹"),
    80: ("二冬汤", "上消"),
    81: ("半夏白术天麻汤", "湿痰壅遏 头旋眼花"),
    82: ("藿朴夏苓汤", "面色混浊如油腻 口气浊腻不知味 舌苔白腻 沉困嗜睡 / 脉息模糊不清 或沉细似伏 断续不匀"),
    83: ("丁香柿蒂散", "久病呃逆 下寒"),
    84: ("一贯煎", "肝血衰少 脘痛 胁疼"),
    85: ("易黄汤", "带下而色黄 其气腥秽 黄带"),
    86: ("宣郁通经汤", "经前腹疼数日 紫黑块"),
    87: ("完带汤", "下流白物 如涕如唾 白带"),
    88: ("清经散", "先期经来 其经甚多"),
    89: ("清肝止淋汤", "带下而色红 淋沥不断 赤带"),
    90: ("两地汤", "先期经来只一、二点"),
    91: ("四妙勇安汤", "生手、足各指 初生或白色痛极 或如粟米起一黄泡 久则溃烂 痛不可忍"),
    92: ("身痛逐瘀汤", "肩痛 臂痛 腰痛 腿痛 周身疼痛 痹症"),
    93: ("除湿胃苓汤", "蛇串疮 湿者色黄白 水皰大小不等 作烂流水"),
    94: ("枇杷清肺饮", "肺经血热 每发于面鼻 起碎疙瘩 色赤肿痛 破出白粉汁"),
    95: ("黄连膏", "生于鼻窍内 初觉干燥疼痛 状如粟粒 甚则鼻外色红微肿 若干燥"),
    96: ("五味消毒饮", "疔疮 毒势不尽 憎寒壮热仍作"),
    97: ("桃红四物汤", "血多有块 色紫稠粘"),
    98: ("散偏汤", "或痛在右 或痛在左 半边头痛 有时重有时轻"),
    99: ("清燥救肺汤", "诸气膹郁 诸痿喘呕"),
    100: ("凉血地黄汤", "痔肿痛出血"),
}


# 目录未编号时，以原文中的条件或转折语切分。脉象与同一片段对应。
CUTS = {
    6: ("若厥愈足温",),
    41: ("或因酒色过度", "及病后气不收敛"),
    42: ("又疗脾胃受湿",),
    72: ("初起二三日",),
}


def sections(source, n):
    points = [0]
    for marker in CUTS.get(n, ()):
        if source.count(marker) != 1:
            raise ValueError(f"第{n}项片段界限需要核对")
        points.append(source.index(marker))
    points.append(len(source))
    return [source[a:b] for a, b in zip(points, points[1:])]


def parse_terms(piece, source, n):
    label, sep, terms = piece.partition("|")
    if not sep:
        label, terms = "", piece
    if label.startswith("条文"):
        marker = label[-1]
        if source.count(marker) != 1:
            raise ValueError(f"第{n}项 {label} 需要重新核对")
        source = re.split("[①②③]", source.split(marker)[1])[0]
    symptoms, _, pulse = terms.partition("/")
    entry = {"symptoms": symptoms.split(), "pulse": pulse.split()}
    for field, words in entry.items():
        pos = 0
        for word in words:
            found = source.find(word, pos)
            if found < 0:
                raise ValueError(f"第{n}项 {label} {field} 无法原文定位 {word!r}")
            pos = found + len(word)
    return {"label": label, **entry}


def build(rows, formulas):
    by_id = {f["id"]: f for f in formulas}
    result = []
    for no, name, source in rows:
        n = int(no)
        fid = f"f{n:03d}"
        formula = by_id[fid]
        check_name, *pieces = KEYS[n]
        if not name == check_name == formula["name"]:
            raise ValueError(f"第{n}项方名不一致")
        if (formula["locator"] != f"古代经典名方目录（第一批）第{n}项"
                or unquote(formula["url"]) != URL + "#:~:text=" + name):
            raise ValueError(f"第{n}项目录链接不一致")
        spans = sections(source, n)
        if n in CUTS and len(spans) != len(pieces):
            raise ValueError(f"第{n}项分段数不符")
        passages = [parse_terms(piece, spans[i] if n in CUTS else source, n)
                    for i, piece in enumerate(pieces)]
        entry = {"id": fid}
        for field in ("symptoms", "pulse"):
            entry[field] = list(dict.fromkeys(word for part in passages for word in part[field]))
        if len(passages) > 1:
            entry["passages"] = passages
        entry.update(source=formula["locator"], url=formula["url"])
        result.append(entry)
    return result


def main():
    parser = argparse.ArgumentParser(description="从经典名方目录第一批复核方证索引")
    parser.add_argument("--html", type=Path, help="使用本地保存的官方 HTML，禁用下载")
    parser.add_argument("--check", action="store_true", help="仅校验，不写文件")
    args = parser.parse_args()
    directory = BASE / "data"
    formulas = json.loads((directory / "formulas.json").read_text(encoding="utf-8-sig"))
    rows = get_rows(args.html)
    result = build(rows, formulas)
    target = directory / "patterns.json"
    if args.check:
        if result != json.loads(target.read_text(encoding="utf-8-sig")):
            raise ValueError("已保存的索引与重建结果不一致")
    else:
        payload = "[\n" + ",\n".join(
            json.dumps(item, ensure_ascii=False, separators=(",", ":")) for item in result
        ) + "\n]\n"
        target.write_bytes(payload.encode("utf-8"))
    print("原文核对通过", len(result), "条，脉象", sum(bool(x["pulse"]) for x in result),
          "条，分段", sum("passages" in x for x in result), "条")


if __name__ == "__main__":
    main()

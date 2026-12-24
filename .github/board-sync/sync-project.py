#!/usr/bin/env python3
"""照 issue 與 PR 的標籤，把 repo 連結的 GitHub Project（看板）同步成一致。

兩個地方用同一支：
  - set-status-label.ps1／.sh 切完標籤後呼叫，也可以單獨跑（補同步）：
      python sync-project.py --repo owner/repo --number 12 --kind issue
      python sync-project.py --repo owner/repo --number 34 --kind pr
  - 專案的 .github/workflows/board-sync.yml（標籤一變動就跑）：這支和 status-labels.json 複製到專案的 .github/board-sync/
      python3 .github/board-sync/sync-project.py --repo owner/repo --strict

每次都比對整個看板，只改不一致的卡片，所以漏跑一次、下一次就會補上。--number 只決定一定要印出結果的是哪一張。
規則（名稱讀 status-labels.json）：
  - issue 本身、或它處理中（開著、「相關 issue」寫了它）的 PR 有 project.human.keys 任一個標籤 → project.human.column（待人工處理）
  - 否則已關閉的 issue → project.closed（完成）；開著的 → 狀態標籤的 labels[].project；
    開著、沒有狀態標籤：卡片在「待人工處理」時移到「待處理」，其他欄位不動
  - PR 不上看板，由它的 issue 代表。沒有相關 issue 的 PR 有人工介入標籤時，PR 自己放「待人工處理」；
    之後開著的照狀態標籤、合併或關閉的放「完成」
  - 卡片在「待人工處理」時，文字欄位 project.human.reason 寫原因（例如「PR #60「待合併」：照 PR 留言處理…」，下一步來自 project.human.next），離開時清空；看板沒有這個欄位時自動建
  - 看板上還沒有的卡片：開著而且有欄位可放的、或需要人工處理的才加
  - Status 沒有 human.column 時用 human.legacy；Status 沒有對應選項、已關閉的 Project、已封存的卡片不動

輸出：PROJECT:<title>=<欄位> #<編號>（有原因時後面加「（<原因>）」）、PROJECT:none、PROJECT:skip #<編號>、
  PROJECT_CLOSED_WORKFLOW_OFF:<title> <url>/workflows、PROJECT_REASON_FIELD_CREATED:<title> <url>、
  PROJECT_REASON_FIELD_HIDDEN:<title> <url> <原因>（欄位建好了，但沒辦法讓卡片顯示它，要在網頁開）、
  PROJECT_STYLE_DIFF:<title> <url>（欄位的名稱、顏色、說明或順序和 project.options 不同）、PROJECT_SYNC_FAILED <原因>
一律 exit 0，失敗不影響切標籤的結果；加 --strict 時失敗 exit 1（workflow 用，才看得出失敗）。
Windows 的 Python 會把 print 換成 \\r\\n，輸出一律用 sys.stdout.buffer 加 \\n。
"""
import argparse
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# 專案的 .github/board-sync/ 兩個檔放在一起；plugin 裡在 references/
CONFIG = next(p for p in (os.path.join(HERE, "status-labels.json"), os.path.join(HERE, "..", "references", "status-labels.json"))
              if os.path.exists(p) or "references" in p)

LABELS = "labels(first:100){nodes{name}}"
ISSUE = "id number state " + LABELS
PR = "id number state body " + LABELS


def out(text):
    sys.stdout.buffer.write((text + "\n").encode("utf-8"))
    sys.stdout.buffer.flush()


def gql(query, missing_ok=False, **variables):
    r = subprocess.run(["gh", "api", "graphql", "--input", "-"], input=json.dumps({"query": query, "variables": variables}),
                       capture_output=True, text=True, encoding="utf-8")
    try:
        data = json.loads(r.stdout)
    except ValueError:
        raise RuntimeError((r.stderr + r.stdout).strip() or "gh 沒有回應")
    errors = data.get("errors") or []
    if missing_ok:
        errors = [e for e in errors if e.get("type") != "NOT_FOUND"]
    if errors or not data.get("data"):
        raise RuntimeError("; ".join(e.get("message", "") for e in errors) or r.stderr.strip() or r.stdout.strip())
    return data["data"]


def pages(query, path, **variables):
    """讀完一個有分頁的清單。query 用 $after，path 是到 connection 的欄位。"""
    after = None
    while True:
        node = gql(query, after=after, **variables)
        for key in path:
            node = node[key]
        yield from node["nodes"]
        if not node["pageInfo"]["hasNextPage"]:
            return
        after = node["pageInfo"]["endCursor"]


def related_issues(repo, body):
    """PR 描述「## 相關 issue」區塊裡的同 repo issue 編號。"""
    m = re.search(r"^##\s*相關 issue\s*$(.*?)(?=^##\s|\Z)", (body or "").replace("\r\n", "\n"), flags=re.M | re.S)
    if not m:
        return []
    nums = []
    url = re.escape(f"https://github.com/{repo}/issues/")
    for line in m.group(1).splitlines():
        if not re.search(r"\b(Closes|Related to)\b", line, flags=re.I):
            continue
        for n in re.findall(r"(?:(?<![\w/])#|" + url + r")(\d+)", line, flags=re.I):
            if int(n) not in nums:
                nums.append(int(n))
    return nums


class Board:
    def __init__(self, cfg, repo):
        self.cfg, self.repo, self.project = cfg, repo, cfg["project"]
        self.human = self.project["human"]
        by_key = {d["key"]: d["name"] for d in cfg["labels"] + cfg["flags"]}
        self.human_names = [by_key[k] for k in self.human["keys"]]
        self.next = {by_key[k]: text for k, text in self.human.get("next", {}).items()}
        self.owner, self.name = repo.split("/")
        self.items = {}  # 編號 -> issue 或 PR（GitHub 的 issue 和 PR 共用編號）

    def names(self, item):
        return {label["name"] for label in item["labels"]["nodes"]}

    def human_labels(self, item):
        have = self.names(item)
        return [n for n in self.human_names if n in have]

    def reasons(self, ref, marks):
        return [f"{ref}「{m}」" + (f"：{self.next[m]}" if m in self.next else "") for m in marks]

    def load(self, cards):
        """讀開著的 issue 與 PR、已關閉但要人處理的 issue、看板上的卡片、PR 提到的 issue。"""
        head = "query($o:String!,$n:String!,$after:String%s){repository(owner:$o,name:$n){"
        page = "pageInfo{hasNextPage endCursor} nodes{%s}}}}"
        who = {"o": self.owner, "n": self.name}
        for issue in pages(head % "" + "issues(first:100,after:$after,states:OPEN){" + page % ISSUE, ["repository", "issues"], **who):
            self.items[issue["number"]] = {"kind": "issue", **issue}
        for pr in pages(head % "" + "pullRequests(first:100,after:$after,states:OPEN){" + page % PR, ["repository", "pullRequests"], **who):
            self.items[pr["number"]] = {"kind": "pr", **pr}
        closed = "issues(first:100,after:$after,states:CLOSED,labels:$l){"
        for issue in pages(head % ",$l:[String!]" + closed + page % ISSUE, ["repository", "issues"], l=self.human_names, **who):
            self.items[issue["number"]] = {"kind": "issue", **issue}
        for content in cards:
            self.items.setdefault(content["number"], content)
        self.links = {n: related_issues(self.repo, i["body"]) for n, i in self.items.items() if i["kind"] == "pr"}
        unknown = sorted({n for nums in self.links.values() for n in nums} - set(self.items))
        for i in range(0, len(unknown), 50):
            ask = " ".join(f"i{n}:issue(number:{n}){{{ISSUE}}}" for n in unknown[i:i + 50])
            got = gql("query($o:String!,$n:String!){repository(owner:$o,name:$n){" + ask + "}}", missing_ok=True, **who)["repository"]
            for issue in filter(None, got.values()):
                self.items[issue["number"]] = {"kind": "issue", **issue}
        # 編號打錯、或寫的是 PR 的，不算相關 issue
        self.links = {n: [i for i in nums if self.items.get(i, {}).get("kind") == "issue"] for n, nums in self.links.items()}

    def want(self, number, current):
        """回傳（欄位, 原因）；欄位是 None 時不動。current 是卡片目前的欄位，還沒有卡片時是 None。"""
        item = self.items[number]
        is_open = item["state"] == "OPEN"
        why = []
        if item["kind"] == "issue":
            why += self.reasons(f"issue #{number}", self.human_labels(item))
            for n, nums in sorted(self.links.items()):
                marks = self.human_labels(self.items[n])
                if number in nums and marks and self.items[n]["state"] == "OPEN":
                    why += self.reasons(f"PR #{n}", marks)
        elif is_open and not self.links[number] and self.human_labels(item):
            why += self.reasons(f"PR #{number}", self.human_labels(item))
        if why:
            return self.human["column"], "；".join(why)
        if item["kind"] == "pr" and current is None:
            return None, ""
        if not is_open:
            return (self.project["closed"] if current is not None else None), ""
        have = self.names(item)
        status = next((d["project"] for d in self.cfg["labels"] if d["name"] in have), None)
        if status is None and current in [self.human["column"]] + self.human["legacy"]:
            status = self.cfg["labels"][0]["project"]
        return status, ""


BOARDS = """query($o:String!,$n:String!,$f:String!,$r:String!){repository(owner:$o,name:$n){projectsV2(first:50){nodes{
id title url closed workflows(first:50){nodes{name enabled}}
status:field(name:$f){... on ProjectV2SingleSelectField{id options{id name color description}}}
reason:field(name:$r){... on ProjectV2Field{id dataType}}}}}}"""

CARDS = """query($p:ID!,$f:String!,$r:String!,$after:String){node(id:$p){... on ProjectV2{items(first:100,after:$after,archivedStates:[ARCHIVED,NOT_ARCHIVED]){
pageInfo{hasNextPage endCursor} nodes{id isArchived
status:fieldValueByName(name:$f){... on ProjectV2ItemFieldSingleSelectValue{name}}
reason:fieldValueByName(name:$r){... on ProjectV2ItemFieldTextValue{text}}
content{... on Issue{kind:__typename %s repository{nameWithOwner}} ... on PullRequest{kind:__typename %s repository{nameWithOwner}}}}}}}}""" % (ISSUE, PR)


def show_field(p, field):
    """讓看板檢視的卡片顯示這個欄位。只在剛建好欄位時做一次，之後使用者自己隱藏就不再打開；失敗不影響同步。"""
    try:
        views = gql("query($p:ID!){node(id:$p){... on ProjectV2{views(first:50){nodes{id layout configuration{"
                    "visibleFields(first:100){nodes{... on ProjectV2FieldCommon{id}}}}}}}}}", p=p["id"])["node"]["views"]["nodes"]
        for view in views:
            ids = [f["id"] for f in view["configuration"]["visibleFields"]["nodes"] if f]
            if view["layout"] == "BOARD_LAYOUT" and field not in ids:
                gql("mutation($v:ID!,$ids:[ID!]){updateProjectV2View(input:{viewId:$v,configuration:{visibleFieldIds:$ids}})"
                    "{projectV2View{id}}}", v=view["id"], ids=ids + [field])
    except (RuntimeError, KeyError, TypeError) as e:
        out(f"PROJECT_REASON_FIELD_HIDDEN:{p['title']} {p['url']} " + re.sub(r"\s+", " ", str(e)))


def reason_field(p, name):
    """「人工處理原因」欄位的 id；沒有時建一個，建不了（例如同時有另一次同步剛建好）時重讀一次。"""
    if p["reason"]:
        if p["reason"].get("dataType") != "TEXT":
            raise RuntimeError(f"{p['title']} 的欄位「{name}」不是文字欄位")
        return p["reason"]["id"]
    try:
        made = gql("mutation($p:ID!,$n:String!){createProjectV2Field(input:{projectId:$p,dataType:TEXT,name:$n})"
                   "{projectV2Field{... on ProjectV2Field{id dataType}}}}", p=p["id"], n=name)
        p["reason"] = made["createProjectV2Field"]["projectV2Field"]
        out(f"PROJECT_REASON_FIELD_CREATED:{p['title']} {p['url']}")
        show_field(p, p["reason"]["id"])
    except RuntimeError:
        p["reason"] = gql("query($p:ID!,$n:String!){node(id:$p){... on ProjectV2{field(name:$n){... on ProjectV2Field{id dataType}}}}}",
                          missing_ok=True, p=p["id"], n=name)["node"]["field"]
        if not p["reason"]:
            raise  # 真的建不了：印原本的原因
    return p["reason"]["id"]


def set_reason(p, name, item, text):
    """寫「人工處理原因」；text 是空字串時清空。"""
    field = reason_field(p, name)
    if text:
        gql("mutation($p:ID!,$i:ID!,$f:ID!,$v:String!){updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,"
            "fieldId:$f,value:{text:$v}}){projectV2Item{id}}}", p=p["id"], i=item, f=field, v=text)
    else:
        gql("mutation($p:ID!,$i:ID!,$f:ID!){clearProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,fieldId:$f})"
            "{projectV2Item{id}}}", p=p["id"], i=item, f=field)


def sync_board(cfg, repo, p, asked):
    """同步一個看板。asked 是一定要印出結果的編號；回傳印過的編號。"""
    project, human = cfg["project"], cfg["project"]["human"]
    options = p["status"]["options"]
    cards, contents = {}, []
    for card in pages(CARDS, ["node", "items"], p=p["id"], f=project["field"], r=human["reason"]):
        content = card["content"] or {}
        if (content.get("repository") or {}).get("nameWithOwner", "").lower() != repo.lower():
            continue  # 草稿，或別的 repo 的卡片
        cards[content["number"]] = card
        contents.append({**content, "kind": "issue" if content["kind"] == "Issue" else "pr"})
    board = Board(cfg, repo)
    board.load(contents)
    shown = set()
    show = set(asked) | {i for n in asked for i in board.links.get(n, [])}
    for number in sorted(board.items):
        card = cards.get(number)
        if card and card["isArchived"]:
            continue
        current = (card["status"] or {}).get("name", "") if card else None
        column, reason = board.want(number, current)
        choices = [column] + (human["legacy"] if column == human["column"] else [])
        option = next((o for c in choices for o in options if o["name"] == c), None)
        before = ((card or {}).get("reason") or {}).get("text") or ""
        if not option:
            if before and not reason:  # 欄位不動，但原因已經不成立
                set_reason(p, human["reason"], card["id"], "")
            continue
        if current == option["name"] and before == reason:
            if number in show:
                out(f"PROJECT:{p['title']}={option['name']} #{number}" + (f"（{reason}）" if reason else ""))
                shown.add(number)
            continue
        item = card["id"] if card else gql(
            "mutation($p:ID!,$c:ID!){addProjectV2ItemById(input:{projectId:$p,contentId:$c}){item{id}}}",
            p=p["id"], c=board.items[number]["id"])["addProjectV2ItemById"]["item"]["id"]
        if before != reason:  # 先寫原因再移欄：卡片進「待人工處理」時就看得到
            set_reason(p, human["reason"], item, reason)
        if current != option["name"]:
            gql("mutation($p:ID!,$i:ID!,$f:ID!,$v:String!){updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,"
                "fieldId:$f,value:{singleSelectOptionId:$v}}){projectV2Item{id}}}",
                p=p["id"], i=item, f=p["status"]["id"], v=option["id"])
        out(f"PROJECT:{p['title']}={option['name']} #{number}" + (f"（{reason}）" if reason else ""))
        shown.add(number)
    closed = next((w for w in p["workflows"]["nodes"] if w["name"] == "Item closed"), None)
    if closed and not closed["enabled"]:
        out(f"PROJECT_CLOSED_WORKFLOW_OFF:{p['title']} {p['url']}/workflows")
    # 欄位和標準不同（舊的看板、在網頁上改過）：只提醒，修正用 setup-repo.py project
    standard = [(o["name"], o["color"], o["description"]) for o in project["options"]]
    names = {o[0] for o in standard}
    if [(o["name"], o["color"], o["description"] or "") for o in options if o["name"] in names] != standard:
        out(f"PROJECT_STYLE_DIFF:{p['title']} {p['url']}")
    return shown


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", required=True)
    ap.add_argument("--number", type=int)
    ap.add_argument("--kind", choices=["issue", "pr"], default="issue", help="相容舊的呼叫方式，不影響結果")
    ap.add_argument("--strict", action="store_true")
    a = ap.parse_args()
    asked = [a.number] if a.number else []
    try:
        with open(CONFIG, encoding="utf-8") as f:
            cfg = json.load(f)
        owner, name = a.repo.split("/")
        # 看板沒有那個欄位時 GitHub 回 NOT_FOUND、欄位是 null，不算失敗
        found = gql(BOARDS, missing_ok=True, o=owner, n=name, f=cfg["project"]["field"], r=cfg["project"]["human"]["reason"])["repository"]
        if not found:
            raise RuntimeError(f"讀不到 {a.repo}（權杖沒有權限，或名稱不對）")
        boards = [p for p in found["projectsV2"]["nodes"] if not p["closed"] and (p["status"] or {}).get("options")]
        if not boards:
            out("PROJECT:none")
        shown = set()
        for p in boards:
            shown |= sync_board(cfg, a.repo, p, asked)
        if boards and asked and not shown:
            out(f"PROJECT:skip #{a.number}")
    except Exception as e:  # 同步失敗不影響切標籤
        out("PROJECT_SYNC_FAILED " + re.sub(r"\s+", " ", f"{e}" or type(e).__name__))
        return 1 if a.strict else 0
    return 0


if __name__ == "__main__":
    sys.exit(main())

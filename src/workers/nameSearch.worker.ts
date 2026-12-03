import type {
  NameOption,
  PageRequest,
  WorkerRequest,
  WorkerResponse,
} from '../types'

const TOTAL = 1_000_000
const SEARCH_CHUNK = 50_000
const RESULT_PAGE_SIZE = 32

const surnames = [
  '林', '沈', '苏', '周', '顾', '江', '陆', '许',
  '陈', '唐', '宋', '叶', '程', '韩', '温', '季',
  '裴', '谢', '秦', '夏', '白', '傅', '贺', '简',
]

const givenNames = [
  '清越', '知远', '予安', '时雨', '景行', '若川', '思齐', '映雪',
  '望舒', '南乔', '嘉树', '云舟', '星野', '明澈', '书言', '闻溪',
  '叙白', '砚秋', '照棠', '怀瑾', '与安', '听澜', '既明', '令仪',
  '青梧', '观南', '临风', '月白', '蕴之', '昭然', '沐晴', '亦舟',
  '言蹊', '安歌', '知微', '栖迟', '云舒', '湘君', '赋雪', '容与',
]

const names = new Array<string>(TOTAL)

for (let index = 0; index < TOTAL; index += 1) {
  const surname = surnames[(index * 7) % surnames.length]
  const given =
    givenNames[
      (index * 13 + Math.floor(index / surnames.length)) % givenNames.length
    ]
  const code = String(index + 1).padStart(6, '0')
  names[index] = `${surname}${given} ${code}`
}

let latestSearchId = 0
let completedSearchId = -1
let completedQuery = ''
let matchedIndices: number[] = []
let completedTotal = 0

function optionAt(index: number): NameOption {
  const text = names[index]
  const splitAt = text.lastIndexOf(' ')
  return {
    id: index,
    name: text.slice(0, splitAt),
    code: text.slice(splitAt + 1),
  }
}

function optionsAt(offset: number, limit: number): NameOption[] {
  const end = Math.min(completedTotal, offset + limit)
  const items: NameOption[] = []

  if (end <= offset) {
    return items
  }

  if (completedQuery === '') {
    for (let index = offset; index < end; index += 1) {
      items.push(optionAt(index))
    }
    return items
  }

  for (let position = offset; position < end; position += 1) {
    items.push(optionAt(matchedIndices[position]))
  }
  return items
}

function post(response: WorkerResponse): void {
  self.postMessage(response)
}

function yieldToWorkerQueue(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

async function search(requestId: number, rawQuery: string): Promise<void> {
  const query = rawQuery.trim().toLowerCase()

  if (query === '') {
    if (requestId !== latestSearchId) {
      return
    }

    completedSearchId = requestId
    completedQuery = ''
    matchedIndices = []
    completedTotal = TOTAL
    post({
      type: 'search-result',
      requestId,
      queryId: requestId,
      total: completedTotal,
      offset: 0,
      items: optionsAt(0, RESULT_PAGE_SIZE),
    })
    return
  }

  const matches: number[] = []

  for (let start = 0; start < TOTAL; start += SEARCH_CHUNK) {
    if (requestId !== latestSearchId) {
      return
    }

    const end = Math.min(TOTAL, start + SEARCH_CHUNK)
    for (let index = start; index < end; index += 1) {
      if (names[index].includes(query)) {
        matches.push(index)
      }
    }

    await yieldToWorkerQueue()
  }

  if (requestId !== latestSearchId) {
    return
  }

  completedSearchId = requestId
  completedQuery = query
  matchedIndices = matches
  completedTotal = matches.length
  post({
    type: 'search-result',
    requestId,
    queryId: requestId,
    total: completedTotal,
    offset: 0,
    items: optionsAt(0, RESULT_PAGE_SIZE),
  })
}

function handlePageRequest(message: PageRequest): void {
  if (
    message.queryId !== completedSearchId ||
    message.queryId !== latestSearchId
  ) {
    return
  }

  post({
    type: 'page-result',
    requestId: message.requestId,
    queryId: message.queryId,
    offset: message.offset,
    items: optionsAt(message.offset, Math.min(message.limit, 100)),
  })
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const message = event.data

  if (message.type === 'search') {
    latestSearchId = message.requestId
    void search(message.requestId, message.query)
    return
  }

  handlePageRequest(message)
})

post({ type: 'ready', total: TOTAL })

import core from '../../src/assets/acceptance.json' with { type: 'json' }
import snapshot from '../../src/assets/workbench.json' with { type: 'json' }
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => route.fulfill({ status: 503, body: '' }),
  )
  await page.route('**/v1/**', (route) => route.abort())
})

test('compare real snapshot counts, filter, export and check a failed import', async ({ page }) => {
  await page.goto('/eval')
  await expect(page.locator('tbody tr')).toHaveCount(44)
  await page
    .locator('tbody')
    .getByRole('button', { name: /MixedRAG.*语义准确/ })
    .click()
  await expect(page.getByText(/第十六轮 721/)).toBeVisible()
  await page.getByLabel('验收状态').selectOption('unverified')
  await expect(page.locator('tbody tr')).toHaveCount(3)
  const download = page.waitForEvent('download')
  await page.getByText('导出明细').click()
  expect((await download).suggestedFilename()).toBe('riskeval-filtered.csv')
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'input.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert')).toContainText('门槛报告')
  await expect(page.locator('tbody tr')).toHaveCount(3)
})

test('use a source topic, request the two services separately, isolate their keys', async ({ page }) => {
  const sent: string[] = []
  await page.route('**/rag/v1/ask', (route) => {
    sent.push(route.request().headers()['x-api-key'])
    return route.fulfill({ status: 401 })
  })
  await page.route('**/graph/v1/compare-wiki', (route) => {
    sent.push(route.request().headers()['x-api-key'] ?? 'no key')
    const answer = {
      answer: '测试响应',
      citations: [{ chunk_id: 'chunk_A', source: 'page', text: '引用片段' }],
    }
    return route.fulfill({ json: { graphrag: answer, llm_wiki: answer } })
  })
  await page.goto('/data')
  await page.getByLabel('搜索资料').fill('复利')
  await page.locator('article').getByText('文档问答').click()
  await expect(page.getByLabel('问题', { exact: true })).toHaveValue(/复利/)
  await page.getByLabel('服务密钥').fill('local-test-only')
  expect(sent).toEqual([])
  await page.getByText('提交问题', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('401')
  await page.getByText('带入知识推理').click()
  await expect(page.getByLabel('服务密钥')).toHaveValue('')
  await page.getByLabel('检索模式').selectOption('compare')
  await page.getByText('开始对比').click()
  await expect(page.getByText('测试响应')).toHaveCount(2)
  await page.locator('summary').first().click()
  await expect(page.getByText('引用片段').first()).toBeVisible()
  expect(sent).toEqual(['local-test-only', 'no key'])
  await page.getByLabel('搜索 Wiki').fill('var_vs_es')
  await page.getByRole('button', { name: 'VaR', exact: true }).click()
  await expect(page.getByText('terms/VaR.txt::chunk_0')).toBeVisible()
})

test('render all five workspaces within the desktop and mobile viewports', async ({
  page,
}, testInfo) => {
  const exceptions: string[] = []
  page.on('pageerror', (e) => exceptions.push(e.message))
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    for (const [path, heading] of [
      ['eval', '评测中心'],
      ['data', '语料治理'],
      ['ask', '文档问答'],
      ['knowledge', '知识推理'],
      ['workspace', '任务执行'],
    ]) {
      await page.goto('/' + path)
      await expect(page.getByRole('heading', { name: heading, exact: true, level: 1 })).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath(path + '-' + width + '.png') })
      expect
        .soft(await page.locator('body').evaluate((el) => el.scrollWidth), path + ' width')
        .toBeLessThanOrEqual(width)
    }
  }
  await page.getByRole('button', { name: '项目导航' }).click()
  await page.getByRole('link', { name: /评测中心/ }).click()
  await expect(page.getByRole('heading', { name: '评测中心' })).toBeVisible()
  expect(exceptions).toEqual([])
})

test('returning to the workspace reads an open task without resubmission', async ({ page }) => {
  let writes = 0
  let completed = false
  await page.route(
    (url) => url.pathname === '/api/tasks',
    (route) => {
      writes++
      return route.fulfill({ json: { task_id: 'test-1', created_at: 1000, status: 'pending' } })
    },
  )
  await page.route(
    (url) => url.pathname === '/api/tasks/test-1',
    (route) =>
      route.fulfill({
        json: {
          id: 'test-1',
          description: '测试读取',
          created_at: 1000,
          updated_at: 2000,
          status: completed ? 'completed' : 'running',
          result: completed ? { summary: '结果已核对' } : null,
        },
      }),
  )
  await page.goto('/')
  await page.getByTestId('task-description-input').fill('测试读取')
  await page.getByTestId('submit-task-button').click()
  await expect(page.getByTestId('active-task-status')).toHaveText('执行中')
  await page.getByRole('link', { name: /评测中心/ }).click()
  await expect(page.getByRole('heading', { name: '评测中心' })).toBeVisible()
  completed = true
  await page.getByRole('link', { name: /任务执行/ }).click()
  await expect(page.getByTestId('active-task-status')).toHaveText('已完成')
  await expect(page.getByTestId('active-task-id')).toContainText('test-1')
  expect(writes).toBe(1)
})

test('import valid report and catalog summaries without a network write', async ({ page }) => {
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST') writes.push(request.url())
  })
  const load = async (obj: unknown) =>
    page.locator('input[type=file]').setInputFiles({
      name: 'snapshot.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(obj)),
    })
  await page.goto('/eval')
  await load({ passed: false, metrics: snapshot.r11 })
  await expect(page.getByText('本地导入', { exact: false })).toBeVisible()
  await page.getByLabel('验收状态').selectOption('pass')
  await expect(page.locator('tbody tr')).toHaveCount(28)
  await page.getByText('返回快照').click()
  await expect(page.locator('tbody tr')).toHaveCount(44)
  await page.goto('/data')
  await load({
    snapshot_id: 'a'.repeat(64),
    agentic: 2,
    graph: 3,
    distinct_content: 5,
    same_bytes_both: 0,
    path_conflicts: ['mismatch.txt'],
  })
  await page.getByText(/同名异文/).click()
  await expect(page.getByText('mismatch.txt')).toBeVisible()
  await page.getByText('移除摘要').click()
  await expect(page.getByText('mismatch.txt')).toHaveCount(0)
  expect(writes).toEqual([])
})

test('MultiAgent labels agree across navigation, workspace and historical reports', async ({
  page,
}, testInfo) => {
  await page.goto('/workspace')
  const item = page.getByRole('link', { name: /任务执行.*MultiAgent/ })
  await expect(item).toHaveAttribute('aria-current', 'page')
  await item.screenshot({ path: testInfo.outputPath('multiagent.png') })
  await expect(page.locator('header').getByText('MultiAgent', { exact: true })).toBeVisible()
  await expect(page.getByText('Backend', { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: /评测中心/ }).click()
  await page.getByLabel('项目', { exact: true }).selectOption({ label: 'MultiAgent' })
  await page
    .locator('tbody')
    .getByRole('button', { name: /MultiAgent.*单轮任务完成/ })
    .click()
  await expect(page.getByText('backend.single_turn', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: '打开 MultiAgent' }).click()
  await expect(page).toHaveURL(/\/workspace$/)
})

test('specialist tools keep chat, graph comparisons and same-origin probes', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/rag/healthz', (r) => r.fulfill({ json: { status: 'ok' } }))
  await page.route('**/graph/readyz', (r) => r.fulfill({ json: { status: 'ready', chunks_count: 25 } }))
  await page.route('**/rag/v1/chat', (r) => r.fulfill({ status: 401, json: {} }))
  await page.route('**/graph/v1/compare', (r) => r.fulfill({ status: 401, json: {} }))
  await page.goto('/ask')
  const agent = page.getByRole('link', { name: '多轮与证据' })
  await expect(agent).toHaveAttribute('href', '/tools/agentic/')
  await page.goto('/tools/agentic/')
  await expect(page.locator('#health-text')).toHaveText('API Healthy')
  await page.locator('#chat-mode-toggle').check({ force: true })
  await expect(page.locator('#mode-indicator')).toContainText('/rag/v1/chat')
  await page.locator('#question-input').fill('测试问答')
  const chat = page.waitForRequest('**/rag/v1/chat')
  await page.locator('#submit-btn').click()
  expect((await chat).postDataJSON().messages).toEqual([{ role: 'user', content: '测试问答' }])
  await expect(page.locator('#passkey-bar')).toBeVisible()
  await page.getByRole('link', { name: /返回文档问答/ }).click()
  await expect(page).toHaveURL(/\/ask$/)
  await page.goto('/knowledge')
  await expect(page.getByRole('link', { name: '路径与消融' })).toHaveAttribute('href', '/tools/graph/')
  await page.goto('/tools/graph/')
  await expect(page.locator('#status-text')).toContainText('25 切片')
  await page.locator('#mode-compare-btn').click()
  await page.locator('#question-input').fill('对比')
  const pair = page.waitForRequest('**/graph/v1/compare')
  await page.locator('#submit-btn').click()
  expect((await pair).postDataJSON().question).toBe('对比')
  await page.getByRole('link', { name: /返回知识推理/ }).click()
  await expect(page).toHaveURL(/\/knowledge$/)
  expect(errors).toEqual([])
})


test('switch the three five-metric panels independently of the release gates', async ({ page }) => {
  await page.goto('/eval')
  const summary = page.getByRole('region', { name: '核心指标进度' })
  await expect(summary).toContainText(core.acceptance.r17.at_least_90 + ' / 14')
  await expect(summary).toContainText(core.acceptance.r17.met + ' / 14')
  const panel = page.getByRole('region', { name: '核心业务指标' })
  await expect(summary).toContainText('真实任务完成率 73.33%')
  await expect(panel).toContainText('10/12')
  const tracked = panel.getByRole('listitem').filter({ hasText: '真实任务完成率' })
  await expect(tracked).toContainText('单独跟踪')
  await expect(tracked).toContainText('33 / 45')
  await expect(tracked).not.toContainText('达标')
  const tally = { MultiAgent: '4 / 4', AgenticRAG: '5 / 5', MixedRAG: core.acceptance.r17.projects.MixedRAG.met + ' / 5' }
  for (const name of ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const) {
    await panel.getByRole('button', { name, exact: true }).click()
    await expect(panel.getByRole('listitem')).toHaveCount(5)
    await expect(panel).toContainText(tally[name] + ' 项达标')
    for (const row of core.profile.r17[name]) {
      if (row.id === 'single_turn') continue
      const item = panel.getByRole('listitem').filter({ has: page.getByText(row.label, { exact: true }) })
      await expect(item).toContainText('目标 ' + row.target + '% · ' + (row.status === 'pass' ? '达标' : '未达标'))
    }
  }
  await expect(panel).toContainText('800 份')
  await expect(panel).toContainText('676/800')
  await expect(panel).toContainText('90.13%')
  const graded = panel.getByRole('listitem').filter({ hasText: '分级 nDCG@10' })
  for (const round of ['r16', 'r17'] as const) {
    await expect(graded).toContainText((core.profile[round].MixedRAG[0].value! * 100).toFixed(2) + '%')
  }
  await panel.getByText('同一候选池内的排序变化').click()
  await expect(panel.getByText(/800 份排名按同一套标注核算/)).toBeVisible()
  const history = panel.getByRole('complementary', { name: '历史诊断' })
  await expect(history).toContainText('文件级 nDCG@10')
  await expect(history).toContainText('57.62% → ' + (100 * core.fileNdcg.r17).toFixed(2) + '%')
  await expect(history).toContainText('不参与验收')
  await expect(history).not.toContainText(/90%|目标|达标/)
  await expect(panel.getByRole('list')).not.toContainText('文件级')
  const replay = panel.getByText('第十六轮 · 排名回放 86.37%')
  await replay.click()
  await expect(panel.getByText(/未重新生成回答/)).toBeVisible()
  await expect(panel.getByRole('list')).not.toContainText('86.37%')
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 920 })
    await expect(history).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await panel.screenshot({ path: test.info().outputPath('graded-' + width + '.png') })
  }
  await panel.getByRole('button', { name: 'MultiAgent', exact: true }).click()
  await expect(history).toHaveCount(0)
  await expect(page.locator('tbody tr')).toHaveCount(44)
})

#!/usr/bin/env node

const fs = require('fs')
const path = require('path')

const rootDir = path.resolve(__dirname, '..')
const envPath = path.join(rootDir, 'miniprogram', '.env')
const projectConfigPath = path.join(rootDir, 'project.config.json')

function parseEnv(content) {
  const result = {}
  const lines = content.split(/\r?\n/)

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const equalIndex = trimmed.indexOf('=')
    if (equalIndex === -1) continue

    const key = trimmed.slice(0, equalIndex).trim()
    let value = trimmed.slice(equalIndex + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    result[key] = value
  }

  return result
}

function main() {
  if (!fs.existsSync(envPath)) {
    console.error(`Missing env file: ${envPath}`)
    process.exit(1)
  }

  const envContent = fs.readFileSync(envPath, 'utf8')
  const env = parseEnv(envContent)
  const appId = env.WECHAT_APP_ID

  if (!appId) {
    console.error('WECHAT_APP_ID is missing in miniprogram/.env')
    process.exit(1)
  }

  if (!fs.existsSync(projectConfigPath)) {
    console.error(`Missing project config: ${projectConfigPath}`)
    process.exit(1)
  }

  const projectConfigContent = fs.readFileSync(projectConfigPath, 'utf8')
  let projectConfig
  try {
    projectConfig = JSON.parse(projectConfigContent)
  } catch (error) {
    console.error(`Invalid JSON in project.config.json: ${error.message}`)
    process.exit(1)
  }

  if (projectConfig.appid === appId) {
    console.log(`No change needed. project.config.json appid is already ${appId}`)
    return
  }

  projectConfig.appid = appId
  fs.writeFileSync(projectConfigPath, `${JSON.stringify(projectConfig, null, '\t')}\n`)
  console.log(`Updated project.config.json appid to ${appId}`)
}

main()

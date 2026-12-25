import React, { useState, useEffect, useCallback, useRef } from 'react'
import styled, { keyframes } from 'styled-components'
import PhoneSelector from './PhoneSelector'
import * as SUONE_API from '../../services/suone'

const AUTO_SYNC_KEY = 'suoneAutoSync'
const POLL_DELAY = 5000
const AUTO_SYNC_TIMEOUT = 60000

const findVerificationCode = result => {
  if (typeof result !== 'string') return null
  const match = result.match(/(?:^|\D)(\d{6}|\d{4})(?!\d)/)
  return match
    ? { code: match[1], index: match.index + match[0].length - match[1].length }
    : null
}

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`

const LoadingMask = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  z-index: 9999;
`

const Spinner = styled.div`
  width: 48px;
  height: 48px;
  border: 4px solid rgba(255, 255, 255, 0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: ${spin} 0.8s linear infinite;
`

const GlobalLoading = () => (
  <LoadingMask>
    <Spinner />
  </LoadingMask>
)

const ErrorMessage = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  box-sizing: border-box;
  max-width: 90%;
  margin: 24px auto;
  padding: 16px 24px;
  color: #d8000c;
  background: #ffecec;
  border: 1px solid #ffbaba;
  border-radius: 8px;
  font-size: 16px;
  line-height: 1.6;
  word-break: break-word;

  @media (max-width: 768px) {
    max-width: 100%;
    margin: 16px auto;
    padding: 12px 16px;
    font-size: 14px;
  }
`

const Card = styled.div`
  box-sizing: border-box;
  max-width: 480px;
  margin: 24px auto;
  padding: 24px;
  background: #fff;
  border: 1px solid #eee;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);

  @media (max-width: 768px) {
    max-width: 100%;
    margin: 0;
    padding: 16px;
    border: none;
    border-radius: 0;
    box-shadow: none;
  }
`

const Title = styled.h2`
  margin: 0 0 16px;
  font-size: 20px;
  font-weight: 600;
  color: #222;
  text-align: center;
`

const BalanceRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  margin-bottom: 4px;
  color: #666;
  font-size: 15px;
  background: #f7f9fc;
  border-radius: 8px;

  strong {
    color: #409eff;
    font-size: 18px;
  }
`

const BalanceValue = styled.span`
  display: inline-flex;
  align-items: center;
`

const RefreshButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-left: 8px;
  padding: 0;
  color: #409eff;
  background: transparent;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;

  svg {
    width: 16px;
    height: 16px;
  }

  &:disabled {
    color: #a0cfff;
    cursor: not-allowed;
  }

  &:disabled svg {
    animation: ${spin} 0.8s linear infinite;
  }
`

const RefreshIcon = () => (
  <svg viewBox="0 0 1024 1024" fill="currentColor" aria-hidden="true">
    <path d="M909.1 209.3l-56.4 44.1C775.8 155.1 656.2 92 521.9 92 290 92 102.3 279.5 102 511.5 101.7 743.7 289.8 932 521.9 932c181.3 0 335.8-115 394.6-276.1 1.5-4.2-.7-8.9-4.9-10.3l-56.7-19.5a8 8 0 0 0-10.1 4.8c-1.8 5-3.8 10-5.9 14.9-17.3 41-42.1 77.8-73.7 109.4A344.77 344.77 0 0 1 655.9 829c-42.3 17.9-87.4 27-133.8 27-46.5 0-91.5-9.1-133.8-27A341.5 341.5 0 0 1 279 755.2a342.16 342.16 0 0 1-73.7-109.4c-17.9-42.4-27-87.4-27-133.9s9.1-91.5 27-133.9c17.3-41 42.1-77.8 73.7-109.4 31.6-31.6 68.4-56.4 109.3-73.8 42.3-17.9 87.4-27 133.8-27 46.5 0 91.5 9.1 133.8 27a341.5 341.5 0 0 1 109.3 73.8c9.9 9.9 19.2 20.4 27.8 31.4l-60.2 47a8 8 0 0 0 3 14.1l175.6 43c5 1.2 9.9-2.6 9.9-7.7l.8-180.9c-.1-6.6-7.8-10.3-13-6.2z" />
  </svg>
)

const QueryRow = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 16px;
`

const AutoSyncLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  color: #606266;
  font-size: 14px;
  cursor: pointer;

  input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: #409eff;
    cursor: pointer;
  }
`

const QueryCountdown = styled.span`
  display: block;
  margin-top: 2px;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.6;
`

const QueryButton = styled.button`
  display: block;
  box-sizing: border-box;
  flex: 1;
  min-width: 0;
  min-height: 48px;
  padding: 12px 16px;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  background: #409eff;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.2s ease;

  &:hover {
    background: #66b1ff;
  }

  &:active {
    background: #3a8ee6;
  }

  &:disabled {
    background: #a0cfff;
    cursor: not-allowed;
  }
`

const ResultBox = styled.div`
  box-sizing: border-box;
  margin-top: 16px;
  padding: 16px;
  color: ${props => (props.$success ? '#276738' : '#333')};
  font-size: 15px;
  line-height: 1.8;
  text-align: left;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: ${props => (props.$success ? '#edf8ee' : '#f0f7ff')};
  border: 1px solid ${props => (props.$success ? '#b7dfbd' : '#d6e8ff')};
  border-radius: 10px;
`

const CodeGroup = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  flex-wrap: wrap;
  vertical-align: middle;
`

const CodeHighlight = styled.mark`
  padding: 2px 8px;
  color: #14532d;
  background: #c8efce;
  border-radius: 5px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 2px;
`

const CopyCodeButton = styled.button`
  padding: 4px 8px;
  color: #276738;
  background: #fff;
  border: 1px solid #9dcea5;
  border-radius: 5px;
  font-size: 13px;
  line-height: 1.5;
  cursor: pointer;

  &:hover {
    background: #dcf4df;
  }

  &:focus-visible {
    outline: 2px solid #276738;
    outline-offset: 2px;
  }
`

export default ({ accessToken }) => {
  const [balance, setBalance] = useState()

  const [error, setError] = useState()

  const [phoneList, setPhoneList] = useState([])

  const [checkResult, setCheckResult] = useState()

  const [targetPhone, setTargetPhone] = useState('')

  const [gettingInfo, setGettingInfo] = useState(false)

  const [refreshingBalance, setRefreshingBalance] = useState(false)
  const [autoSync, setAutoSync] = useState(false)
  const [polling, setPolling] = useState(false)
  const [querying, setQuerying] = useState(false)
  const [nextQueryAt, setNextQueryAt] = useState(0)
  const [countdown, setCountdown] = useState(0)
  const [copyState, setCopyState] = useState('')
  const autoSyncRef = useRef(false)
  const pollTimerRef = useRef(null)
  const syncTimeoutRef = useRef(null)
  const syncDeadlineRef = useRef(0)
  const copyTimerRef = useRef(null)
  const querySessionRef = useRef(0)
  const queryContextRef = useRef(null)
  const mountedRef = useRef(true)

  const stopPolling = useCallback(() => {
    clearTimeout(pollTimerRef.current)
    clearTimeout(syncTimeoutRef.current)
    pollTimerRef.current = null
    syncTimeoutRef.current = null
    syncDeadlineRef.current = 0
    querySessionRef.current += 1
    queryContextRef.current = null
    setPolling(false)
    setQuerying(false)
    setNextQueryAt(0)
    setCountdown(0)
  }, [])

  const expireAutoSync = useCallback(() => {
    autoSyncRef.current = false
    setAutoSync(false)
    stopPolling()
    try {
      localStorage.setItem(AUTO_SYNC_KEY, 'false')
    } catch (e) {
      console.error(e)
    }
  }, [stopPolling])

  const startSyncTimeout = useCallback(
    session => {
      clearTimeout(syncTimeoutRef.current)
      syncDeadlineRef.current = Date.now() + AUTO_SYNC_TIMEOUT
      syncTimeoutRef.current = setTimeout(() => {
        if (
          mountedRef.current &&
          session === querySessionRef.current &&
          autoSyncRef.current &&
          queryContextRef.current &&
          !queryContextRef.current.complete
        ) {
          expireAutoSync()
        }
      }, AUTO_SYNC_TIMEOUT)
    },
    [expireAutoSync]
  )

  useEffect(() => {
    try {
      const enabled = localStorage.getItem(AUTO_SYNC_KEY) === 'true'
      autoSyncRef.current = enabled
      setAutoSync(enabled)
    } catch (e) {
      console.error(e)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    stopPolling()
    setCheckResult('')
    return () => {
      mountedRef.current = false
      querySessionRef.current += 1
      queryContextRef.current = null
      clearTimeout(pollTimerRef.current)
      clearTimeout(syncTimeoutRef.current)
      syncDeadlineRef.current = 0
      clearTimeout(copyTimerRef.current)
    }
  }, [accessToken, stopPolling])

  useEffect(() => {
    setCopyState('')
    clearTimeout(copyTimerRef.current)
  }, [checkResult])

  useEffect(() => {
    if (!polling || querying || !nextQueryAt) return undefined
    const updateCountdown = () => {
      setCountdown(Math.max(0, Math.ceil((nextQueryAt - Date.now()) / 1000)))
    }
    updateCountdown()
    const timer = setInterval(updateCountdown, 250)
    return () => clearInterval(timer)
  }, [polling, querying, nextQueryAt])

  const getBalance = () => {
    setRefreshingBalance(true)
    SUONE_API.getBalance(accessToken)
      .then(result => {
        if (typeof result === 'string') {
          if (result.startsWith('ERROR')) {
            setError(result)
          } else {
            setBalance(result)
            setError(undefined)
          }
        }
        console.log(result)
      })
      .catch(error => {
        setError('服务不可用')
      })
      .finally(() => {
        setRefreshingBalance(false)
      })
  }

  const tapPhone = useCallback(async (phone, session) => {
    await SUONE_API.tapPhone(phone)
    if (mountedRef.current && session === querySessionRef.current) {
      localStorage.setItem('prevPhone', phone)
    }
  }, [])

  const getCode = useCallback(
    async function query(phone, session, manual = false) {
      const isCurrent = () => {
        if (!mountedRef.current || session !== querySessionRef.current) {
          return false
        }
        if (
          autoSyncRef.current &&
          syncDeadlineRef.current &&
          Date.now() >= syncDeadlineRef.current
        ) {
          expireAutoSync()
          return false
        }
        return true
      }
      if (!isCurrent()) return
      const context = queryContextRef.current
      context.pending = true
      setQuerying(true)
      setNextQueryAt(0)

      try {
        const result = await SUONE_API.getCode(accessToken, phone)
        if (!isCurrent()) return
        const text = typeof result === 'string' ? result : ''
        const verification = findVerificationCode(text)
        setCheckResult(text || '暂未收到验证码')
        context.complete = Boolean(verification)
        if (verification) {
          setPolling(false)
          clearTimeout(syncTimeoutRef.current)
          syncTimeoutRef.current = null
          syncDeadlineRef.current = 0
        }
        if (text && (manual || verification)) {
          tapPhone(phone, session).catch(error => console.error(error))
        }
      } catch (error) {
        if (isCurrent()) setCheckResult('查询失败，请稍后重试')
        console.error(error)
      } finally {
        if (isCurrent()) {
          context.pending = false
          setQuerying(false)
          if (autoSyncRef.current && !context.complete) {
            const delay = Math.min(
              POLL_DELAY,
              syncDeadlineRef.current - Date.now()
            )
            setCountdown(Math.ceil(delay / 1000))
            setNextQueryAt(Date.now() + delay)
            setPolling(true)
            pollTimerRef.current = setTimeout(
              () => query(phone, session),
              delay
            )
          }
        }
      }
    },
    [accessToken, tapPhone, expireAutoSync]
  )

  const handleQuery = () => {
    if (!targetPhone || gettingInfo || querying || polling) return
    stopPolling()
    setCheckResult('')
    const session = querySessionRef.current
    queryContextRef.current = {
      phone: targetPhone,
      session,
      pending: false,
      complete: false,
    }
    if (autoSyncRef.current) startSyncTimeout(session)
    getCode(targetPhone, session, true)
  }

  const handleAutoSyncChange = event => {
    const enabled = event.target.checked
    autoSyncRef.current = enabled
    setAutoSync(enabled)
    try {
      localStorage.setItem(AUTO_SYNC_KEY, String(enabled))
    } catch (e) {
      console.error(e)
    }
    clearTimeout(pollTimerRef.current)
    pollTimerRef.current = null
    clearTimeout(syncTimeoutRef.current)
    syncTimeoutRef.current = null
    syncDeadlineRef.current = 0
    const context = queryContextRef.current
    if (enabled && context && !context.complete) {
      startSyncTimeout(context.session)
    }
    setPolling(Boolean(enabled && context && !context.complete))
    setNextQueryAt(0)
    setCountdown(0)
    if (enabled && context && !context.complete && !context.pending) {
      setCountdown(POLL_DELAY / 1000)
      setNextQueryAt(Date.now() + POLL_DELAY)
      pollTimerRef.current = setTimeout(
        () => getCode(context.phone, context.session),
        POLL_DELAY
      )
    }
  }

  const handleCopyCode = async () => {
    const verification = findVerificationCode(checkResult)
    if (!verification) return
    const session = querySessionRef.current
    try {
      let copied = false
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(verification.code)
          copied = true
        } catch (e) {
          // Fall back when clipboard access is unavailable or denied.
        }
      }
      if (!copied) {
        const textarea = document.createElement('textarea')
        textarea.value = verification.code
        textarea.readOnly = true
        textarea.style.position = 'fixed'
        textarea.style.top = '-9999px'
        document.body.appendChild(textarea)
        try {
          textarea.select()
          if (!document.execCommand('copy')) throw new Error('Copy failed')
        } finally {
          document.body.removeChild(textarea)
        }
      }
      if (!mountedRef.current || session !== querySessionRef.current) return
      setCopyState('copied')
      clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => setCopyState(''), 1500)
    } catch (error) {
      if (mountedRef.current && session === querySessionRef.current) {
        setCopyState('error')
      }
      console.error(error)
    }
  }

  useEffect(() => {
    getBalance()
  }, [])

  useEffect(() => {
    SUONE_API.getHistoryPhoneList().then(pList => {
      setPhoneList(pList)

      const prevPhone = localStorage.getItem('prevPhone')
      const prevPhoneIndex = pList.indexOf(prevPhone)

      if (prevPhone && prevPhoneIndex > -1) {
        setTargetPhone(pList[prevPhoneIndex + 1] || pList[0])
      } else {
        setTargetPhone(pList[0])
      }
    })
  }, [])

  const handlePhoneSelect = async phone => {
    if (phone === targetPhone) return
    stopPolling()
    setCheckResult('')
    const session = querySessionRef.current
    setGettingInfo(true)
    try {
      const flag = await checkPhone(phone)
      if (mountedRef.current && session === querySessionRef.current && flag) {
        setTargetPhone(phone)
      }
    } catch (e) {
      console.error(e)
    } finally {
      if (mountedRef.current && session === querySessionRef.current) {
        setGettingInfo(false)
      }
    }
  }

  const checkPhone = phone => {
    return SUONE_API.getPhoneInfo(accessToken, phone)
      .then(result => {
        if (result && result.startsWith('ERROR')) {
          if (phone) {
            SUONE_API.removePhoneInPhoneList(phone).then(result => {
              setPhoneList(result)
            })
            alert(`${phone} ${result}`)
          }
          return false
        } else {
          return result
        }
      })
      .catch(error => console.error(error))
  }

  const handleOnMore = async () => {
    stopPolling()
    setCheckResult('')
    const session = querySessionRef.current
    setGettingInfo(true)
    try {
      const nextPhone = await checkPhone('')
      if (!mountedRef.current || session !== querySessionRef.current) return
      if (nextPhone) {
        setTargetPhone(nextPhone)
        const nextPhoneList = await SUONE_API.addPhoneToHistory(nextPhone)
        if (mountedRef.current && session === querySessionRef.current) {
          setPhoneList(nextPhoneList)
        }
      }
    } catch (e) {
      console.error(e)
    } finally {
      if (mountedRef.current && session === querySessionRef.current) {
        setGettingInfo(false)
      }
    }
  }

  const verification = findVerificationCode(checkResult)

  if (error) {
    return <ErrorMessage>{error}</ErrorMessage>
  }

  if (typeof balance === 'undefined') {
    return <GlobalLoading />
  }

  return (
    <Card>
      <Title>金地广场停车</Title>
      <BalanceRow>
        <span>余额</span>
        <BalanceValue>
          <strong>{balance}</strong>
          <RefreshButton
            title="刷新余额"
            disabled={refreshingBalance}
            onClick={getBalance}
          >
            <RefreshIcon />
          </RefreshButton>
        </BalanceValue>
      </BalanceRow>
      <PhoneSelector
        selectedPhone={targetPhone}
        phoneList={phoneList}
        onSelect={handlePhoneSelect}
        onMore={handleOnMore}
      />

      {gettingInfo && <GlobalLoading />}

      <QueryRow>
        <QueryButton
          type="button"
          disabled={!targetPhone || gettingInfo || querying || polling}
          aria-busy={querying || polling}
          onClick={handleQuery}
        >
          {querying ? (
            '查询中…'
          ) : polling ? (
            <>
              自动同步中，每 5 秒查询一次
              <QueryCountdown>下次查询：{countdown} 秒</QueryCountdown>
            </>
          ) : (
            '查询'
          )}
        </QueryButton>
        <AutoSyncLabel>
          <input
            type="checkbox"
            checked={autoSync}
            onChange={handleAutoSyncChange}
          />
          自动同步
        </AutoSyncLabel>
      </QueryRow>
      {checkResult ? (
        <ResultBox $success={Boolean(verification)} role="status">
          {verification ? (
            <>
              {checkResult.slice(0, verification.index)}
              <CodeGroup>
                <CodeHighlight>{verification.code}</CodeHighlight>
                <CopyCodeButton
                  type="button"
                  onClick={handleCopyCode}
                  aria-label="复制验证码"
                >
                  {copyState === 'copied'
                    ? '已复制'
                    : copyState === 'error'
                    ? '复制失败，重试'
                    : '复制'}
                </CopyCodeButton>
              </CodeGroup>
              {checkResult.slice(verification.index + verification.code.length)}
            </>
          ) : (
            checkResult
          )}
        </ResultBox>
      ) : null}
    </Card>
  )
}

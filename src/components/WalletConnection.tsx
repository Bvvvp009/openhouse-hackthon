'use client'

import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useAccount, useChainId } from 'wagmi'
import { useState } from 'react'

interface WalletConnectionProps {
  onPermissionlessToggle: (enabled: boolean) => void
  isPermissionlessEnabled: boolean
  isSettingUpDelegation?: boolean
}

export default function WalletConnection({ 
  onPermissionlessToggle, 
  isPermissionlessEnabled,
  isSettingUpDelegation = false
}: WalletConnectionProps) {
  const { address, isConnected } = useAccount()
  const chainId = useChainId()
  const [isToggling, setIsToggling] = useState(false)

  const getChainSymbol = (chainId: number) => {
    switch (chainId) {
      case 42161:
        return 'ARB'
      case 421614:
        return 'ARB-SEP'
      case 1:
        return 'ETH'
      case 11155111:
        return 'SEP'
      default:
        return 'UNK'
    }
  }

  const handlePermissionlessToggle = async (enabled: boolean) => {
    setIsToggling(true)
    try {
      onPermissionlessToggle(enabled)
    } finally {
      setIsToggling(false)
    }
  }

  return (
    <div className="space-y-3">
      {/* Wallet Connection */}
      <div className="relative">
        <ConnectButton.Custom>
          {({
            account,
            chain,
            openAccountModal,
            openChainModal,
            openConnectModal,
            authenticationStatus,
            mounted,
          }) => {
            const ready = mounted && authenticationStatus !== 'loading'
            const connected = ready && account && chain && (!authenticationStatus || authenticationStatus === 'authenticated')

            return (
              <div
                {...(!ready && {
                  'aria-hidden': true,
                  'style': {
                    opacity: 0,
                    pointerEvents: 'none',
                    userSelect: 'none',
                  },
                })}
              >
                {(() => {
                  if (!connected) {
                    return (
                      <button
                        onClick={openConnectModal}
                        type="button"
                        className="w-full px-4 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium rounded-lg transition-all duration-200 flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M17.778 8.222c-4.296-4.296-11.26-4.296-15.556 0A1 1 0 01.808 6.808c5.076-5.076 13.308-5.076 18.384 0a1 1 0 01-1.414 1.414zM14.95 11.05c-3.124-3.124-8.19-3.124-11.314 0a1 1 0 01-1.414-1.414c3.9-3.9 10.226-3.9 14.142 0a1 1 0 01-1.414 1.414zM12.12 13.88c-1.171-1.171-3.073-1.171-4.244 0a1 1 0 01-1.415-1.415c1.951-1.951 5.118-1.951 7.07 0a1 1 0 01-1.415 1.415zM9 16a1 1 0 112 0 1 1 0 01-2 0z" clipRule="evenodd" />
                        </svg>
                        <span>Connect Wallet</span>
                      </button>
                    )
                  }

                  if (chain.unsupported) {
                    return (
                      <button
                        onClick={openChainModal}
                        type="button"
                        className="w-full px-4 py-3 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-all duration-200 flex items-center justify-center space-x-2"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                        </svg>
                        <span>Wrong Network</span>
                      </button>
                    )
                  }

                  return (
                    <div className="space-y-2">
                      {/* Network Button */}
                      <button
                        onClick={openChainModal}
                        type="button"
                        className="w-full px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium rounded-lg transition-all duration-200 flex items-center justify-center space-x-2"
                      >
                        <div className="w-3 h-3 bg-green-400 rounded-full"></div>
                        <span>{getChainSymbol(chain.id)}</span>
                      </button>

                      {/* Account Button */}
                      <button
                        onClick={openAccountModal}
                        type="button"
                        className="w-full px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-sm font-medium rounded-lg transition-all duration-200 flex items-center justify-center space-x-2"
                      >
                        <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                          <span className="text-xs font-bold text-white">
                            {account.displayName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="truncate">{account.displayName}</span>
                      </button>
                    </div>
                  )
                })()}
              </div>
            )
          }}
        </ConnectButton.Custom>
      </div>

      {/* Permissionless Toggle */}
      {isConnected && (
        <div className="bg-gray-900/50 rounded-lg p-3 border border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
              <span className="text-sm text-gray-300">Permissionless</span>
            </div>
            
            <button
              onClick={() => handlePermissionlessToggle(!isPermissionlessEnabled)}
              disabled={isToggling || isSettingUpDelegation}
              className={`
                relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-800
                ${isPermissionlessEnabled 
                  ? 'bg-blue-600' 
                  : 'bg-gray-600'
                }
                ${isToggling || isSettingUpDelegation ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              `}
            >
              <span
                className={`
                  inline-block h-4 w-4 transform rounded-full bg-white transition duration-200 ease-in-out
                  ${isPermissionlessEnabled ? 'translate-x-6' : 'translate-x-1'}
                `}
              />
            </button>
          </div>
          
          {isSettingUpDelegation && (
            <div className="mt-2 p-2 bg-yellow-900/20 border border-yellow-500/30 rounded text-xs text-yellow-300">
              <div className="flex items-center space-x-1">
                <svg className="w-3 h-3 animate-spin" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                </svg>
                <span>Setting up delegation...</span>
              </div>
            </div>
          )}
          
          {isPermissionlessEnabled && !isSettingUpDelegation && (
            <div className="mt-2 space-y-2">
              <div className="p-2 bg-blue-900/20 border border-blue-500/30 rounded text-xs text-blue-300">
                <div className="flex items-center space-x-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span>Agent can execute transactions directly</span>
                </div>
              </div>
              
              {process.env.NEXT_PUBLIC_SPONSORED === 'true' ? (
                <div className="p-2 bg-green-900/20 border border-green-500/30 rounded text-xs text-green-300">
                  <div className="flex items-center space-x-1">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>Gas fees sponsored by BICO</span>
                  </div>
                </div>
              ) : (
                <div className="p-2 bg-yellow-900/20 border border-yellow-500/30 rounded text-xs text-yellow-300">
                  <div className="flex items-center space-x-1">
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>Self-funded transactions</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

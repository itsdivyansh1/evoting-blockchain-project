# Blockchain Voting System

A decentralized voting application built on blockchain technology using Ethereum.

## Features

- **Decentralized Voting** - Votes are recorded on the blockchain, ensuring transparency and immutability
- **Wallet-Based Authentication** - Uses MetaMask for secure wallet connection
- **Real-Time Results** - Live voting statistics and charts
- **Candidate Management** - Admin can register and manage candidates
- **Proposal System** - Users can submit candidate proposals
- **Copy to Clipboard** - Easy copying of candidate addresses

## Tech Stack

- **Frontend:** React.js, React Bootstrap
- **Blockchain:** Solidity, ethers.js
- **Networks:** Ganache (local), Sepolia TestNet
- **Wallet:** MetaMask

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure MetaMask

**For Ganache (Local Testing):**
1. Open Ganache and keep it running
2. In MetaMask: Settings → Networks → Add Network
3. Fill in:
   - Network Name: `Ganache Local`
   - RPC URL: `http://127.0.0.1:7545`
   - Chain ID: `1337`
   - Currency Symbol: `ETH`

**For Sepolia TestNet:**
1. In MetaMask: Settings → Networks → Add Network → Add a network manually
2. Fill in:
   - Network Name: `Sepolia`
   - RPC URL: `https://sepolia.infura.io/v3/YOUR_INFURA_KEY`
   - Chain ID: `11155111`
   - Currency Symbol: `ETH`
   - Block Explorer: `https://sepolia.etherscan.io`

### 3. Deploy Contract

**Using Remix IDE:**
1. Go to https://remix.ethereum.org
2. Create `BlockchainVoting.sol` and paste contract code
3. Compile the contract (Solidity Compiler)
4. Deploy (Deploy & Run Transactions)
5. Select "Injected Provider - MetaMask"
6. Deploy and copy the contract address

### 4. Update Contract Address

In `src/App.js`, update:
```javascript
const DEFAULT_CONTRACT_ADDRESS = "YOUR_CONTRACT_ADDRESS";
```

### 5. Build and Run

```bash
npm run build
npm start
```

## How to Use

### Admin (Contract Owner)
1. Connect MetaMask with the **deployer wallet**
2. Go to **Admin** tab
3. Add at least **2 candidates** with their wallet addresses
4. Candidates are now available for voting

### Voters
1. Connect MetaMask (any wallet)
2. Go to **Dashboard** to view candidates
3. Go to **Vote** tab
4. Enter your name and candidate's address
5. Confirm and cast your vote

### Testing Multiple Voters
1. Create multiple MetaMask accounts or use Incognito windows
2. Import accounts from Ganache for testing
3. Each wallet can vote once

## Contract Functions

| Function | Description |
|----------|-------------|
| `setCandidate(address, name)` | Register a new candidate (admin only) |
| `setVote(id, name, voterAddress, candidateAddress)` | Cast a vote |
| `getCandidates()` | Get all candidates |
| `getVoters()` | Get all voters |
| `requestForNextVoting(address, name)` | Submit a proposal |

## Project Structure

```
├── contracts/
│   └── BlockchainVoting.sol    # Smart contract
├── src/
│   ├── App.js                  # Main application
│   ├── App.css                 # Styles
│   ├── artifacts/              # Compiled contract ABI
│   └── comp/                   # React components
├── package.json
└── README.md
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Could not retrieve contract data" | Check contract address and network |
| "Already Voted" | Each wallet can only vote once |
| "Only manager can perform this" | Connect with deployer's wallet |
| Need 2+ candidates | Add candidates via Admin tab |

## Networks

- **Ganache:** Local testing (Chain ID: 1337)
- **Sepolia:** Public test network (Chain ID: 11155111)

## License

MIT

# LedgerLearn

LedgerLearn connects teacher and student dashboards to the `AssignmentProgressTracker` contract on Sepolia. Ethers.js v6 reads assignments from the connected wallet and submits writes through MetaMask. There is no demo-data fallback: without a deployed contract address and Sepolia wallet, the dashboards explain what setup is missing.

## Run locally

```powershell
cd D:\blockchain-progress-tracking\frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The live dashboards are `/teacher` and `/student`. Use test ETH only.

## Deploy the contract with Remix

1. Install MetaMask and create or select a wallet. **Never share or enter your seed phrase or private key in Remix, this app, or a chat.**
2. In MetaMask, enable and select the **Sepolia test network**. Obtain Sepolia test ETH from a faucet you trust; it has no real-world value.
3. Open [Remix](https://remix.ethereum.org/) and create `AssignmentProgressTracker.sol`. Copy the contents of `contracts/AssignmentProgressTracker.sol` into it.
4. In Remix **Solidity Compiler**, choose version **0.8.24** (the source pragma is `^0.8.24`) and compile. Confirm there are no compiler errors.
5. In **Deploy & Run Transactions**, select **Injected Provider - MetaMask**. Confirm Remix shows Sepolia and your intended teacher wallet. Select `AssignmentProgressTracker` and deploy. Review the MetaMask transaction details; never proceed if the network or contract is unexpected.
6. After the deployment transaction confirms, copy the deployed contract address from Remix. The app includes the ABI entries it needs in `lib/ethereum.ts`; the ABI does not need to be configured in an environment variable.
7. The deploying wallet is the contract owner and is authorized as a teacher automatically. To authorize another teacher, connect the owner wallet to the deployed contract in Remix and call `setTeacher` with that teacher's address and `true`. Only the owner can add or remove teachers. The owner address cannot be changed after deployment, so safeguard that wallet. Removing a teacher prevents new assignments from that wallet; the original creator can still review their existing assignments.
8. Copy `.env.example` to `.env.local` and set the deployment address:

   ```dotenv
   NEXT_PUBLIC_ASSIGNMENT_CONTRACT_ADDRESS=0xYourDeployedSepoliaContractAddress
   ```

9. Restart `npm run dev`. Connect MetaMask while on Sepolia. To test the workflow, create an assignment for a different student wallet, switch MetaMask to that student wallet to update progress to 100% and submit, then switch back to the creating teacher wallet to review it.

The contract address is public configuration, not a secret. Do not put private keys, seed phrases, student records that must remain private, or other sensitive information on-chain. Assignment titles, descriptions, wallet addresses, progress, timestamps, events, and transaction hashes are publicly visible. A new deployment has its own separate assignment records; changing the configured address changes which records the app reads. Existing deployments do not gain teacher authorization controls from this source change; deploy the updated contract and configure its new address to use the allowlist.

## On-chain behavior

- Each student wallet entered by a teacher gets its own assignment and transaction.
- Assignments appear only for the connected wallet that created them (teacher view) or is assigned to them (student view).
- The assigned student alone can update progress from 0 to 100 and submit after saving 100%.
- Only the creating teacher can review a submitted assignment.
- Writes wait for a successful transaction receipt before the dashboard refreshes. Confirmed transaction hashes link to Sepolia Etherscan. The contract stores block timestamps; a displayed transaction hash is available in the current page session after a write.
- Deadlines are set to the end of the selected date in UTC. The contract records the deadline but does not prevent late submissions.

## Checks

```powershell
npm run lint
npm run build
```

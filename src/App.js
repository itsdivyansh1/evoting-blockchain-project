import { ethers } from "ethers";
import { Check, Copy } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Modal, Spinner } from "react-bootstrap";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./App.css";
import ABI from "./artifacts/contracts/BlockchainVoting.sol/BlockchainVoting.json";

const DEFAULT_CONTRACT_ADDRESS = "0xbDFc8Fe2e3F10FF0C469fcEac56FA45eC2B1c0A2"; // SET YOUR DEPLOYED CONTRACT ADDRESS HERE
const COLORS = ["#4318FF", "#6AD2FF", "#2D3E8B", "#EFF4FB", "#A3AED0"];

const GANACHE_CHAIN_ID = "0x539"; // 1337 in hex - Ganache default
const GANACHE_PARAMS = {
  chainId: GANACHE_CHAIN_ID,
  chainName: "Ganache Local",
  nativeCurrency: {
    name: "Ethereum",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: ["http://127.0.0.1:7545"],
  blockExplorerUrls: [],
};

const switchToGanache = async () => {
  if (!window.ethereum) return;
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: GANACHE_CHAIN_ID }],
    });
  } catch (switchError) {
    if (switchError.code === 4902) {
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [GANACHE_PARAMS],
        });
      } catch (addError) {
        console.error("Failed to add Ganache network:", addError);
      }
    }
  }
};

function App() {
  const [account, setAccount] = useState("");
  const [contract, setContract] = useState(null);
  const [contractAddress, setContractAddress] = useState(
    DEFAULT_CONTRACT_ADDRESS,
  );
  const [contractVerified, setContractVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [voters, setVoters] = useState([]);
  const [proposals, setProposals] = useState([]);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [copied, setCopied] = useState(null);

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [modalContent, setModalContent] = useState({
    title: "",
    message: "",
    type: "",
  });

  const notify = useCallback((title, message, type = "info") => {
    setModalContent({ title, message, type });
    setShowModal(true);
  }, []);

  const verifyContract = useCallback(
    async (address) => {
      try {
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const code = await provider.getCode(address);
        if (code === "0x") {
          notify(
            "Invalid Contract",
            "No contract deployed at this address.",
            "error",
          );
          return false;
        }
        setContractAddress(address);
        setContractVerified(true);
        return true;
      } catch (e) {
        notify(
          "Verification Failed",
          "Could not verify contract. Check the address.",
          "error",
        );
        return false;
      }
    },
    [notify],
  );

  const fetchData = useCallback(
    async (inst) => {
      if (!inst) return;
      try {
        const [c, v, p] = await Promise.all([
          inst.getCandidates(),
          inst.getVoters(),
          inst.getProposals(),
        ]);
        setCandidates(
          c.map((item) => ({
            name: item.name,
            address: item.candidateAddress,
            votes: parseInt(item.voteCount.toString()),
          })),
        );
        setVoters(v);
        setProposals(p);
      } catch (e) {
        console.error(e);
        let errorMsg = "Could not retrieve contract data.";
        notify("Data Fetch Error", errorMsg, "error");
      }
    },
    [notify],
  );

  const connectWallet = useCallback(async () => {
    try {
      setLoading(true);
      await switchToGanache();
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const network = await provider.getNetwork();
      console.log("Connected to network:", network.chainId);
      const votingContract = new ethers.Contract(
        contractAddress,
        ABI,
        provider.getSigner(),
      );
      setAccount(accounts[0]);
      setContract(votingContract);
      setContractVerified(true);
      fetchData(votingContract);
    } catch (e) {
      console.error(e);
      notify("Connection Error", "Failed to connect to MetaMask.", "error");
    } finally {
      setLoading(false);
    }
  }, [fetchData, notify, contractAddress]);

  useEffect(() => {
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          window.location.reload();
        } else {
          setAccount("");
        }
      });
      window.ethereum.on("chainChanged", () => window.location.reload());
      window.ethereum
        .request({ method: "eth_accounts" })
        .then(async (accs) => {
          if (accs[0]) {
            await switchToGanache();
            connectWallet();
          }
        });
    }
  }, [connectWallet]);

  useEffect(() => {
    if (contract && account) {
      fetchData(contract);
    }
  }, [contractAddress, contract, account, fetchData]);

  const handleAction = async (method, args, msg, formReset) => {
    if (!contract)
      return notify(
        "Auth Required",
        "Please connect your wallet first.",
        "error",
      );
    try {
      setLoading(true);
      const tx = await contract[method](...args);
      await tx.wait();
      if (formReset) formReset.reset();
      notify("Success", msg, "success");
      fetchData(contract);
    } catch (e) {
      console.error(e);

      const errorMessage = e.message || e.reason || "";
      const errorData = JSON.stringify(e.data) || "";

      let errorMsg = "Transaction failed.";

      if (
        errorMessage.includes("AlreadyVoted") ||
        errorData.includes("AlreadyVoted")
      ) {
        errorMsg = "Already Voted! Each wallet can only vote once.";
      } else if (
        errorMessage.includes("CandidateCannotVoteForSelf") ||
        errorData.includes("CandidateCannotVoteForSelf")
      ) {
        errorMsg = "You cannot vote for yourself!";
      } else if (
        errorMessage.includes("CandidateAlreadyExists") ||
        errorData.includes("CandidateAlreadyExists")
      ) {
        errorMsg = "This candidate is already registered.";
      } else if (
        errorMessage.includes("CandidateDoesNotExist") ||
        errorData.includes("CandidateDoesNotExist")
      ) {
        errorMsg = "Candidate does not exist.";
      } else if (
        errorMessage.includes("Candidate") ||
        errorData.includes("Candidate")
      ) {
        errorMsg =
          "Need at least 2 candidates before voting. Ask admin to add candidates.";
      } else if (
        errorMessage.includes("manager") ||
        errorMessage.includes("Manager")
      ) {
        errorMsg = "Only the contract manager can perform this action.";
      } else if (e.reason) {
        errorMsg = e.reason;
      }

      notify("Transaction Failed", errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  const totalVotes = candidates.reduce((acc, obj) => acc + (obj.votes || 0), 0);

  return (
    <div className="main-container">
      <header>
        <div className="brand">iVOTE.</div>
        <div style={{ display: "flex", alignItems: "center", gap: "15px" }}>
          {!account && (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <input
                type="text"
                placeholder="Contract Address"
                defaultValue={contractAddress}
                onChange={(e) => setContractAddress(e.target.value)}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: contractVerified
                    ? "2px solid #22c55e"
                    : "1px solid #ddd",
                  fontSize: "12px",
                  width: "280px",
                }}
              />
              <button
                onClick={() => verifyContract(contractAddress)}
                style={{
                  padding: "8px 16px",
                  background: contractVerified ? "#22c55e" : "#4318FF",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                {contractVerified ? "✓ Verified" : "Verify"}
              </button>
            </div>
          )}
          {account ? (
            <div className="badge">
              Connected: {account.slice(0, 6)}...{account.slice(-4)}
            </div>
          ) : (
            <button
              className="connect-btn"
              onClick={connectWallet}
              disabled={loading}
            >
              {loading ? "Connecting..." : "Connect Wallet"}
            </button>
          )}
        </div>
      </header>

      <nav className="navigation">
        <button
          className={`nav-link ${activeTab === "dashboard" ? "active" : ""}`}
          onClick={() => setActiveTab("dashboard")}
        >
          Dashboard
        </button>
        <button
          className={`nav-link ${activeTab === "vote" ? "active" : ""}`}
          onClick={() => setActiveTab("vote")}
        >
          Vote
        </button>
        <button
          className={`nav-link ${activeTab === "proposals" ? "active" : ""}`}
          onClick={() => setActiveTab("proposals")}
        >
          Proposals
        </button>
        <button
          className={`nav-link ${activeTab === "admin" ? "active" : ""}`}
          onClick={() => setActiveTab("admin")}
        >
          Admin
        </button>
      </nav>

      <main>
        {activeTab === "dashboard" && (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">Total Candidates</div>
                <div className="stat-value">{candidates.length}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Total Votes Cast</div>
                <div className="stat-value">{totalVotes}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Proposals</div>
                <div className="stat-value">{proposals.length}</div>
              </div>
            </div>

            <div className="results-container">
              <div className="chart-box">
                <div className="card-title">Live Statistics</div>
                <div style={{ height: "240px" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={candidates}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E0E5F2"
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#A3AED0", fontSize: 12 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#A3AED0", fontSize: 12 }}
                      />
                      <Tooltip
                        cursor={{ fill: "transparent" }}
                        contentStyle={{
                          borderRadius: "0px",
                          border: "none",
                          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
                        }}
                      />
                      <Bar dataKey="votes" radius={[0, 0, 0, 0]} barSize={32}>
                        {candidates.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="list-box">
                <div className="card-title">Candidate List</div>
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Address</th>
                      <th>Votes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.map((c, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>
                          {c.name}
                          <button
                            onClick={() => copyToClipboard(c.name, `name-${i}`)}
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              padding: "4px",
                              verticalAlign: "middle",
                              marginLeft: "6px",
                              color:
                                copied === `name-${i}` ? "#22c55e" : "#A3AED0",
                            }}
                            title="Copy name"
                          >
                            {copied === `name-${i}` ? (
                              <Check size={14} />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                        </td>
                        <td style={{ color: "#A3AED0", fontSize: "12px" }}>
                          {c.address.slice(0, 10)}...
                          <button
                            onClick={() =>
                              copyToClipboard(c.address, `addr-${i}`)
                            }
                            style={{
                              background: "none",
                              border: "none",
                              cursor: "pointer",
                              padding: "4px",
                              verticalAlign: "middle",
                              color:
                                copied === `addr-${i}` ? "#22c55e" : "#A3AED0",
                            }}
                            title="Copy address"
                          >
                            {copied === `addr-${i}` ? (
                              <Check size={14} />
                            ) : (
                              <Copy size={14} />
                            )}
                          </button>
                        </td>
                        <td>
                          <span className="v-pill">{c.votes}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === "vote" && (
          <div className="form-section">
            <div className="card-title">Cast Your Ballot</div>
            <form
              id="vote-form"
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.target.elements;
                handleAction(
                  "setVote",
                  [Date.now(), f.vname.value, account, f.caddr.value],
                  "Your vote has been recorded on the blockchain.",
                  e.target,
                );
              }}
            >
              <div className="field">
                <label>Full Name</label>
                <input
                  name="vname"
                  type="text"
                  required
                  placeholder="Enter your full name"
                />
              </div>
              <div className="field">
                <label>Candidate Address</label>
                <input
                  name="caddr"
                  type="text"
                  required
                  placeholder="Enter candidate's wallet address"
                />
              </div>
              <div className="info-box">
                <small>
                  Your wallet address:{" "}
                  <strong>
                    {account
                      ? `${account.slice(0, 6)}...${account.slice(-4)}`
                      : "Not connected"}
                  </strong>
                </small>
              </div>
              <button
                className="primary-button"
                type="submit"
                disabled={loading || !account}
              >
                {loading ? (
                  <Spinner animation="border" size="sm" />
                ) : (
                  "Confirm & Cast Vote"
                )}
              </button>
            </form>
          </div>
        )}

        {activeTab === "proposals" && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1.5fr",
              gap: "40px",
            }}
          >
            <div className="form-section">
              <div className="card-title">New Proposal</div>
              <form
                id="proposal-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.target.elements;
                  handleAction(
                    "requestForNextVoting",
                    [f.paddr.value, f.pname.value],
                    "Candidate proposal submitted for audit.",
                    e.target,
                  );
                }}
              >
                <div className="field">
                  <label>Name</label>
                  <input name="pname" type="text" required />
                </div>
                <div className="field">
                  <label>Address</label>
                  <input name="paddr" type="text" required />
                </div>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={loading || !account}
                >
                  Submit Proposal
                </button>
              </form>
            </div>
            <div className="list-box">
              <div className="card-title">Pending Proposals</div>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Address</th>
                  </tr>
                </thead>
                <tbody>
                  {proposals.map((p, i) => (
                    <tr key={i}>
                      <td>
                        {p.name}
                        <button
                          onClick={() =>
                            copyToClipboard(p.name, `prop-name-${i}`)
                          }
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: "4px",
                            verticalAlign: "middle",
                            marginLeft: "6px",
                            color:
                              copied === `prop-name-${i}`
                                ? "#22c55e"
                                : "#A3AED0",
                          }}
                          title="Copy name"
                        >
                          {copied === `prop-name-${i}` ? (
                            <Check size={14} />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </td>
                      <td style={{ color: "#A3AED0", fontSize: "12px" }}>
                        {p.candidateAddress.slice(0, 10)}...
                        <button
                          onClick={() =>
                            copyToClipboard(
                              p.candidateAddress,
                              `prop-addr-${i}`,
                            )
                          }
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: "4px",
                            verticalAlign: "middle",
                            color:
                              copied === `prop-addr-${i}`
                                ? "#22c55e"
                                : "#A3AED0",
                          }}
                          title="Copy address"
                        >
                          {copied === `prop-addr-${i}` ? (
                            <Check size={14} />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "admin" && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1.5fr",
              gap: "40px",
            }}
          >
            <div className="form-section">
              <div className="card-title">Register Candidate</div>
              <form
                id="candidate-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.target.elements;
                  handleAction(
                    "setCandidate",
                    [f.addr.value, f.name.value],
                    "Candidate has been officially registered.",
                    e.target,
                  );
                }}
              >
                <div className="field">
                  <label>Name</label>
                  <input name="name" type="text" required />
                </div>
                <div className="field">
                  <label>Address</label>
                  <input name="addr" type="text" required />
                </div>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={loading || !account}
                >
                  Register
                </button>
              </form>
            </div>
            <div className="list-box">
              <div className="card-title">Voter Audit</div>
              <table>
                <thead>
                  <tr>
                    <th>Voter</th>
                    <th>Address</th>
                  </tr>
                </thead>
                <tbody>
                  {voters.map((v, i) => (
                    <tr key={i}>
                      <td>
                        {v.name}
                        <button
                          onClick={() =>
                            copyToClipboard(v.name, `voter-name-${i}`)
                          }
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: "4px",
                            verticalAlign: "middle",
                            marginLeft: "6px",
                            color:
                              copied === `voter-name-${i}`
                                ? "#22c55e"
                                : "#A3AED0",
                          }}
                          title="Copy name"
                        >
                          {copied === `voter-name-${i}` ? (
                            <Check size={14} />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </td>
                      <td style={{ color: "#A3AED0", fontSize: "12px" }}>
                        {v.candidateAddress.slice(0, 10)}...
                        <button
                          onClick={() =>
                            copyToClipboard(
                              v.candidateAddress,
                              `voter-addr-${i}`,
                            )
                          }
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: "4px",
                            verticalAlign: "middle",
                            color:
                              copied === `voter-addr-${i}`
                                ? "#22c55e"
                                : "#A3AED0",
                          }}
                          title="Copy address"
                        >
                          {copied === `voter-addr-${i}` ? (
                            <Check size={14} />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Global Notification Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header
          closeButton
          style={{ borderBottom: "1px solid #eee", borderRadius: 0 }}
        >
          <Modal.Title
            style={{
              fontSize: "16px",
              fontWeight: 700,
              color: modalContent.type === "error" ? "#dc3545" : "#1B2559",
            }}
          >
            {modalContent.title}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body
          style={{ padding: "24px", fontSize: "14px", color: "#4b5563" }}
        >
          {modalContent.message}
        </Modal.Body>
        <Modal.Footer style={{ borderTop: "none", padding: "16px 24px" }}>
          <button
            className="primary-button"
            style={{ width: "auto", padding: "8px 24px" }}
            onClick={() => setShowModal(false)}
          >
            Close
          </button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default App;

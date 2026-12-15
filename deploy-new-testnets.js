// Deploy DECO+DNFT+SimpleAMM on funded legit EVM testnets. Testnet only.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {ethers}=require('ethers');
const BURNER='0xF1d949ed9B0b62508203AB0B91Bf01E73309Ad31';
const CHAINS={
 sepolia:{chainId:11155111,rpc:'https://ethereum-sepolia-rpc.publicnode.com',explorer:'https://eth-sepolia.blockscout.com',sym:'ETH',seed:'0.01',round:'0.00001'},
 'base-sepolia':{chainId:84532,rpc:'https://sepolia.base.org',explorer:'https://sepolia.basescan.org',sym:'ETH',seed:'0.001',round:'0.000001'},
 hoodi:{chainId:560048,rpc:'https://rpc.hoodi.ethpandaops.io',explorer:'https://hoodi.etherscan.io',sym:'ETH',seed:'0.01',round:'0.00001'},
 'arb-sepolia':{chainId:421614,rpc:'https://sepolia-rollup.arbitrum.io/rpc',explorer:'https://sepolia.arbiscan.io',sym:'ETH',seed:'0.001',round:'0.000001'},
 'op-sepolia':{chainId:11155420,rpc:'https://sepolia.optimism.io',explorer:'https://sepolia-optimism.etherscan.io',sym:'ETH',seed:'0.001',round:'0.000001'},
 amoy:{chainId:80002,rpc:'https://polygon-amoy-bor-rpc.publicnode.com',explorer:'https://amoy.polygonscan.com',sym:'POL',seed:'0.1',round:'0.0001'},
 giwa:{chainId:91342,rpc:'https://sepolia-rpc.giwa.io',explorer:'https://sepolia-explorer.giwa.io',sym:'ETH',seed:'0.001',round:'0.000001'},
};
function pk(){const k=Buffer.from(fs.readFileSync(path.join(process.env.HOME,'.config/multichain-wallet/vm-key'),'utf8').trim(),'hex');
 const ks=JSON.parse(fs.readFileSync(path.join(process.env.HOME,'workspace/multichain-wallet/keystore.enc.json'),'utf8'));
 const d=crypto.createDecipheriv('aes-256-gcm',k,Buffer.from(ks.iv,'base64'));d.setAuthTag(Buffer.from(ks.tag,'base64'));
 const payload=JSON.parse(Buffer.concat([d.update(Buffer.from(ks.data,'base64')),d.final()]).toString());
 const key=payload.keys.evm.privateKey;
 if(new ethers.Wallet(key).address!==BURNER)throw new Error('burner mismatch');return key;}
const art=n=>JSON.parse(fs.readFileSync(path.join(__dirname,'build',n+'.json'),'utf8'));
async function deployChain(name,c,key){
 const req=new ethers.FetchRequest(c.rpc);req.timeout=30000;req.setHeader('User-Agent','Mozilla/5.0');
 const p=new ethers.JsonRpcProvider(req,c.chainId,{staticNetwork:true});
 const net=await p.getNetwork();if(Number(net.chainId)!==c.chainId)throw new Error(name+' chain guard');
 const w=new ethers.Wallet(key,p);
 const file=path.join(__dirname,'results-'+name+'.json');
 let r=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{chain:name,chainId:c.chainId,explorer:c.explorer};
 const save=()=>fs.writeFileSync(file,JSON.stringify(r,null,2)+'\n');
 console.log(name,'bal',ethers.formatEther(await p.getBalance(BURNER)),c.sym,'nonce',await p.getTransactionCount(BURNER));
 async function dep(label,artifact,args=[]){
   if(r[label]&&await p.getCode(r[label].address)!=='0x'){console.log(name,label,'exists',r[label].address);return new ethers.Contract(r[label].address,artifact.abi,w);}
   const f=new ethers.ContractFactory(artifact.abi,artifact.bytecode,w);
   const ct=await f.deploy(...args);const tx=ct.deploymentTransaction();
   await ct.waitForDeployment();const rc=await tx.wait();if(rc.status!==1)throw new Error(label+' reverted');
   r[label]={address:await ct.getAddress(),tx:tx.hash};save();console.log(name,label,r[label].address,tx.hash);return ct;}
 const deco=await dep('deco',art('DecoToken'));
 const dnft=await dep('dnft',art('DecoNFT'));
 if(!r.dnftMint){const tx=await dnft.mint(BURNER);const rc=await tx.wait();if(rc.status!==1)throw new Error('mint');r.dnftMint={tokenId:1,tx:tx.hash};save();console.log(name,'mint',tx.hash);}
 const amm=await dep('amm',art('SimpleAMM'),[r.deco.address,ethers.ZeroAddress]);
 if(!r.seed){
   const seedDeco=ethers.parseUnits('10000',18),seedBase=ethers.parseEther(c.seed);
   let tx=await deco.approve(r.amm.address,seedDeco);await tx.wait();
   tx=await amm.addLiquidity(seedDeco,seedBase,{value:seedBase});const rc=await tx.wait();if(rc.status!==1)throw new Error('seed');
   r.seed={deco:'10000',base:c.seed,tx:tx.hash};save();console.log(name,'seed',tx.hash);}
 // test round buy+sell
 if(!r.testRound){
   const amt=ethers.parseEther(c.round);
   const before=await deco.balanceOf(BURNER);
   let tx=await amm.buy(amt,0,{value:amt});let rc=await tx.wait();if(rc.status!==1)throw new Error('buy');
   const got=(await deco.balanceOf(BURNER))-before;
   tx=await deco.approve(r.amm.address,got);await tx.wait();
   const tx2=await amm.sell(got,0);rc=await tx2.wait();if(rc.status!==1)throw new Error('sell');
   r.testRound={buyTx:tx.hash,sellTx:tx2.hash,deco:ethers.formatUnits(got,18)};save();console.log(name,'round',tx.hash,tx2.hash);}
 const res=await amm.getReserves();
 r.reserves={deco:ethers.formatUnits(res[0],18),base:ethers.formatEther(res[1])};
 r.burnerBalance=ethers.formatEther(await p.getBalance(BURNER));
 r.roundSize=c.round;save();
 console.log(name,'DONE reserves',r.reserves,'bal',r.burnerBalance);
 return r;
}
(async()=>{const key=pk();const only=process.argv[2];
 for(const [n,c] of Object.entries(CHAINS)){if(only&&only!==n)continue;
  try{await deployChain(n,c,key);}catch(e){console.error(n,'FAILED',e.message.slice(0,300));}}
})();

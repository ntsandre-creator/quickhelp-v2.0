import { LightningWallet, EscrowService, ReputationSystem } from '../index';

describe('Payments Module', () => {
  describe('LightningWallet', () => {
    let wallet: LightningWallet;

    beforeEach(() => {
      wallet = new LightningWallet();
    });

    afterEach(() => {
      // Cleanup
    });

    it('should initialize wallet', async () => {
      await wallet.initializeWallet();
      const info = wallet.getNodeInfo();
      expect(info).toBeDefined();
      expect(info?.nodeId).toBeDefined();
    });

    it('should generate invoice', async () => {
      await wallet.initializeWallet();
      const invoice = wallet.generateInvoice(1000, 'Test invoice', 3600);
      
      expect(invoice).toBeDefined();
      expect(invoice.amount).toBe(1000);
      expect(invoice.description).toBe('Test invoice');
      expect(invoice.isPaid).toBe(false);
    });

    it('should send payment', async () => {
      await wallet.initializeWallet();
      
      // Set initial balance
      const payment = await wallet.sendPayment('lnbc1000n1p...', 1000);
      
      expect(payment).toBeDefined();
      expect(payment.amount).toBe(1000);
      expect(payment.status).toBe('pending');
    });

    it('should get balance', async () => {
      await wallet.initializeWallet();
      const balance = wallet.getBalance();
      
      expect(balance).toBeDefined();
      expect(typeof balance.confirmed).toBe('number');
      expect(typeof balance.pending).toBe('number');
    });

    it('should open channel', async () => {
      await wallet.initializeWallet();
      
      // Set initial balance
      const channel = await wallet.openChannel('remote-node-id', 100000);
      
      expect(channel).toBeDefined();
      expect(channel.capacity).toBe(100000);
      expect(channel.isActive).toBe(false);
    });

    it('should export wallet', async () => {
      await wallet.initializeWallet();
      const exported = wallet.exportWallet();
      
      expect(exported).toBeDefined();
      expect(exported.mnemonic).toBeDefined();
      expect(exported.nodeId).toBeDefined();
    });

    it('should get wallet stats', async () => {
      await wallet.initializeWallet();
      const stats = wallet.getStats();
      
      expect(stats).toBeDefined();
      expect(typeof stats.isInitialized).toBe('boolean');
      expect(typeof stats.balance).toBe('number');
      expect(typeof stats.channelsCount).toBe('number');
    });
  });

  describe('EscrowService', () => {
    let escrow: EscrowService;

    beforeEach(() => {
      escrow = new EscrowService();
    });

    it('should create escrow', () => {
      const escrowData = escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      
      expect(escrowData).toBeDefined();
      expect(escrowData.taskId).toBe('task1');
      expect(escrowData.buyerId).toBe('buyer1');
      expect(escrowData.sellerId).toBe('seller1');
      expect(escrowData.amount).toBe(10000);
      expect(escrowData.status).toBe('pending');
    });

    it('should lock funds', async () => {
      const escrowData = escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      const tx = await escrow.lockFunds(escrowData.escrowId);
      
      expect(tx).toBeDefined();
      expect(tx.type).toBe('lock');
      expect(tx.status).toBe('pending');
    });

    it('should mark condition as met', () => {
      const escrowData = escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      
      escrow.markConditionMet(escrowData.escrowId, 'completion');
      
      const updated = escrow.getEscrow(escrowData.escrowId);
      const condition = updated?.releaseConditions.find(c => c.type === 'completion');
      expect(condition?.isMet).toBe(true);
    });

    it('should release funds', async () => {
      const escrowData = escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      await escrow.lockFunds(escrowData.escrowId);
      
      const tx = await escrow.releaseFunds(escrowData.escrowId);
      
      expect(tx).toBeDefined();
      expect(tx.type).toBe('release');
      expect(tx.to).toBe('seller1');
    });

    it('should refund funds', async () => {
      const escrowData = escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      await escrow.lockFunds(escrowData.escrowId);
      
      const tx = await escrow.refundFunds(escrowData.escrowId);
      
      expect(tx).toBeDefined();
      expect(tx.type).toBe('refund');
      expect(tx.to).toBe('buyer1');
    });

    it('should initiate dispute', () => {
      const escrowData = escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      
      escrow.initiateDispute(escrowData.escrowId, 'buyer1', 'Work not completed');
      
      const updated = escrow.getEscrow(escrowData.escrowId);
      expect(updated?.status).toBe('disputed');
      expect(updated?.dispute?.reason).toBe('Work not completed');
    });

    it('should resolve dispute', () => {
      const escrowData = escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      escrow.initiateDispute(escrowData.escrowId, 'buyer1', 'Issue');
      
      escrow.resolveDispute(escrowData.escrowId, 'refund-to-buyer');
      
      const updated = escrow.getEscrow(escrowData.escrowId);
      expect(updated?.dispute?.resolution).toBe('refund-to-buyer');
    });

    it('should get escrow stats', () => {
      escrow.createEscrow('task1', 'buyer1', 'seller1', 10000);
      
      const stats = escrow.getStats();
      expect(stats).toBeDefined();
      expect(typeof stats.totalEscrows).toBe('number');
      expect(typeof stats.lockedAmount).toBe('number');
    });
  });

  describe('ReputationSystem', () => {
    let reputation: ReputationSystem;

    beforeEach(() => {
      reputation = new ReputationSystem();
    });

    it('should submit rating', () => {
      const rating = reputation.submitRating(
        'user1',
        'user2',
        'task1',
        5,
        'Great work!',
        [
          { name: 'communication', score: 5 },
          { name: 'quality', score: 5 },
          { name: 'timeliness', score: 5 },
          { name: 'professionalism', score: 5 },
        ]
      );
      
      expect(rating).toBeDefined();
      expect(rating.score).toBe(5);
      expect(rating.from).toBe('user1');
      expect(rating.to).toBe('user2');
    });

    it('should get user reputation', () => {
      reputation.submitRating(
        'user1',
        'user2',
        'task1',
        4,
        'Good',
        [
          { name: 'communication', score: 4 },
          { name: 'quality', score: 4 },
          { name: 'timeliness', score: 4 },
          { name: 'professionalism', score: 4 },
        ]
      );
      
      const rep = reputation.getUserReputation('user2');
      expect(rep).toBeDefined();
      expect(rep.totalRatings).toBeGreaterThan(0);
      expect(rep.averageRating).toBeGreaterThan(0);
    });

    it('should calculate trust score', () => {
      reputation.submitRating(
        'user1',
        'user2',
        'task1',
        5,
        'Perfect',
        [
          { name: 'communication', score: 5 },
          { name: 'quality', score: 5 },
          { name: 'timeliness', score: 5 },
          { name: 'professionalism', score: 5 },
        ]
      );
      
      const rep = reputation.getUserReputation('user2');
      expect(rep.trustScore).toBeGreaterThan(0);
      expect(rep.trustScore).toBeLessThanOrEqual(100);
    });

    it('should record completed task', () => {
      const rep1 = reputation.getUserReputation('user1');
      reputation.recordCompletedTask('user1');
      const rep2 = reputation.getUserReputation('user1');
      
      expect(rep2.completedTasks).toBe(rep1.completedTasks + 1);
    });

    it('should record cancelled task', () => {
      const rep1 = reputation.getUserReputation('user1');
      reputation.recordCancelledTask('user1');
      const rep2 = reputation.getUserReputation('user1');
      
      expect(rep2.cancelledTasks).toBe(rep1.cancelledTasks + 1);
    });

    it('should record dispute resolution', () => {
      const rep1 = reputation.getUserReputation('user1');
      reputation.recordDisputeResolution('user1', true);
      const rep2 = reputation.getUserReputation('user1');
      
      expect(rep2.disputesWon).toBe(rep1.disputesWon + 1);
    });

    it('should get top rated users', () => {
      reputation.submitRating(
        'user1',
        'user2',
        'task1',
        5,
        'Excellent',
        [
          { name: 'communication', score: 5 },
          { name: 'quality', score: 5 },
          { name: 'timeliness', score: 5 },
          { name: 'professionalism', score: 5 },
        ]
      );
      
      const topUsers = reputation.getTopRatedUsers(10);
      expect(Array.isArray(topUsers)).toBe(true);
    });

    it('should get reputation stats', () => {
      reputation.submitRating(
        'user1',
        'user2',
        'task1',
        4,
        'Good',
        [
          { name: 'communication', score: 4 },
          { name: 'quality', score: 4 },
          { name: 'timeliness', score: 4 },
          { name: 'professionalism', score: 4 },
        ]
      );
      
      const stats = reputation.getStats();
      expect(stats).toBeDefined();
      expect(typeof stats.totalRatings).toBe('number');
      expect(typeof stats.averageRating).toBe('number');
    });
  });
});

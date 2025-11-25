import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { NftMarketPlace } from "../target/types/nft_market_place";
import { PublicKey, Keypair } from "@solana/web3.js";
import { 
  TOKEN_PROGRAM_ID, 
  createMint, 
  getOrCreateAssociatedTokenAccount,
  mintTo,
  getAccount
} from "@solana/spl-token";
import { assert } from "chai";

describe("nft-market-place", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.NftMarketPlace as Program<NftMarketPlace>;
  const deployer = provider.wallet as anchor.Wallet;

  const feeBasicPoints = 250; // 2.5% fee

  let treasuryMint: PublicKey;
  let configPda: PublicKey;
  let treasuryPda: PublicKey;

  // Test accounts for listing
  let seller: Keypair;
  let buyer: Keypair;
  let nftMint: PublicKey;
  let paymentMint: PublicKey;
  let sellerNftAta: PublicKey;
  let sellerPaymentAta: PublicKey;
  let buyerNftAta: PublicKey;
  let buyerPaymentAta: PublicKey;

  // Listing details
  const listingId = 1;
  const amountOffered = new BN(1); // 1 NFT
  const amountRequested = new BN(5_000_000); // 5 USDC (6 decimals)

  before(async () => {
    // Create a test mint (e.g., USDC-like token with 6 decimals)
    treasuryMint = await createMint(
      provider.connection,
      deployer.payer,
      deployer.publicKey,
      null,
      6
    );

    // Derive PDAs
    [configPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("config")],
      program.programId
    );

    [treasuryPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("treasury")],
      program.programId
    );

    console.log("\n=== Setup ===");
    console.log("Treasury Mint:", treasuryMint.toString());
    console.log("Config PDA:", configPda.toString());
    console.log("Treasury PDA:", treasuryPda.toString());

    const tx = await program.methods
      .initializeMarketplace(feeBasicPoints)
      .accounts({
        signer: deployer.publicKey,
        treasuryMint: treasuryMint
      })
      .rpc();

    console.log("Initialize transaction signature:", tx);

    // Create test accounts for listing tests
    seller = Keypair.generate();
    buyer = Keypair.generate();

    // Airdrop SOL to seller and buyer
    await provider.connection.confirmTransaction(
      await provider.connection.requestAirdrop(seller.publicKey, 5 * anchor.web3.LAMPORTS_PER_SOL)
    );
    await provider.connection.confirmTransaction(
      await provider.connection.requestAirdrop(buyer.publicKey, 5 * anchor.web3.LAMPORTS_PER_SOL)
    );

    // Create NFT mint (0 decimals for NFT)
    nftMint = await createMint(
      provider.connection,
      deployer.payer,
      deployer.publicKey,
      null,
      0
    );

    // Create payment mint (6 decimals for USDC-like)
    paymentMint = await createMint(
      provider.connection,
      deployer.payer,
      deployer.publicKey,
      null,
      6
    );

    // Create token accounts for seller
    const sellerNftAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      deployer.payer,
      nftMint,
      seller.publicKey
    );
    sellerNftAta = sellerNftAccount.address;

    const sellerPaymentAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      deployer.payer,
      paymentMint,
      seller.publicKey
    );
    sellerPaymentAta = sellerPaymentAccount.address;

    // Create token accounts for buyer
    const buyerNftAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      deployer.payer,
      nftMint,
      buyer.publicKey
    );
    buyerNftAta = buyerNftAccount.address;

    const buyerPaymentAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      deployer.payer,
      paymentMint,
      buyer.publicKey
    );
    buyerPaymentAta = buyerPaymentAccount.address;

    // Mint 1 NFT to seller
    await mintTo(
      provider.connection,
      deployer.payer,
      nftMint,
      sellerNftAta,
      deployer.publicKey,
      1
    );

    // Mint payment tokens to buyer
    await mintTo(
      provider.connection,
      deployer.payer,
      paymentMint,
      buyerPaymentAta,
      deployer.publicKey,
      10_000_000 // 10 USDC
    );

    console.log("\n=== Test Accounts Created ===");
    console.log("Seller:", seller.publicKey.toString());
    console.log("Buyer:", buyer.publicKey.toString());
    console.log("NFT Mint:", nftMint.toString());
    console.log("Payment Mint:", paymentMint.toString());
  });

  it("Successfully initializes the marketplace", async () => {
    const configAccount = await program.account.globalConfig.fetch(configPda);
    
    console.log("\n=== Config Account ===");
    console.log("Owner:", configAccount.owner.toString());
    console.log("Fee Basic Points:", configAccount.feeBasicPoints);

    assert.equal(
      configAccount.owner.toString(),
      deployer.publicKey.toString(),
      "Owner should match deployer"
    );
    assert.equal(
      configAccount.feeBasicPoints,
      feeBasicPoints,
      "Fee basic points should match"
    );

    console.log("✅ Marketplace initialized successfully!");
  });

  describe("Listing Operations", () => {
    let listingPda: PublicKey;
    let listingEscrowPda: PublicKey;

    it("Successfully creates a listing", async () => {
      // Derive PDAs
      [listingPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("listing"),
          nftMint.toBuffer(),
          paymentMint.toBuffer(),
          seller.publicKey.toBuffer(),
          Buffer.from([listingId])
        ],
        program.programId
      );

      [listingEscrowPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("listing_vault"),
          listingPda.toBuffer()
        ],
        program.programId
      );

      console.log("\n=== Creating Listing ===");
      console.log("Listing PDA:", listingPda.toString());
      console.log("Escrow PDA:", listingEscrowPda.toString());

      // Check seller NFT balance before
      const sellerNftBefore = await getAccount(provider.connection, sellerNftAta);
      console.log("Seller NFT balance before:", sellerNftBefore.amount.toString());

      const tx = await program.methods
        .listToken(listingId, amountOffered, amountRequested)
        .accounts({
          seller: seller.publicKey,
          sellerTokenMint: nftMint,
          sellerTokenAta: sellerNftAta,
          paymentTokenMint: paymentMint,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([seller])
        .rpc();

      console.log("List transaction signature:", tx);

      // Verify listing account
      const listingAccount = await program.account.listing.fetch(listingPda);
      console.log("\n=== Listing Account ===");
      console.log("Listing ID:", listingAccount.listingId);
      console.log("Seller:", listingAccount.seller.toString());
      console.log("Amount Offered:", listingAccount.amountOffered.toString());
      console.log("Amount Requested:", listingAccount.amountRequested.toString());
      console.log("Is Active:", listingAccount.isActive);

      assert.equal(listingAccount.listingId, listingId);
      assert.equal(listingAccount.seller.toString(), seller.publicKey.toString());
      assert.equal(listingAccount.amountOffered.toString(), amountOffered.toString());
      assert.equal(listingAccount.amountRequested.toString(), amountRequested.toString());
      assert.isTrue(listingAccount.isActive);

      // Verify NFT was transferred to escrow
      const sellerNftAfter = await getAccount(provider.connection, sellerNftAta);
      const escrowAccount = await getAccount(provider.connection, listingEscrowPda);
      
      console.log("Seller NFT balance after:", sellerNftAfter.amount.toString());
      console.log("Escrow NFT balance:", escrowAccount.amount.toString());

      assert.equal(sellerNftAfter.amount.toString(), "0", "Seller should have 0 NFTs");
      assert.equal(escrowAccount.amount.toString(), "1", "Escrow should have 1 NFT");

      console.log("✅ Listing created successfully!");
    });

    it("Successfully updates a listing", async () => {
      const newAmountRequested = new BN(7_000_000); // Update to 7 USDC

      console.log("\n=== Updating Listing ===");
      console.log("New amount requested:", newAmountRequested.toString());

      const tx = await program.methods
        .updateListing(
          listingId,
          null, // don't update is_active
          newAmountRequested, // update amount_requested
          null // don't update amount_offered
        )
        .accounts({
          seller: seller.publicKey,
          sellerTokenMint: nftMint,
          paymentTokenMint: paymentMint,
        })
        .signers([seller])
        .rpc();

      console.log("Update transaction signature:", tx);

      // Verify the update
      const listingAccount = await program.account.listing.fetch(listingPda);
      console.log("Updated amount requested:", listingAccount.amountRequested.toString());

      assert.equal(
        listingAccount.amountRequested.toString(),
        newAmountRequested.toString(),
        "Amount requested should be updated"
      );

      console.log("✅ Listing updated successfully!");
    });

    it("Successfully updates listing active status", async () => {
      console.log("\n=== Deactivating Listing ===");

      const tx = await program.methods
        .updateListing(
          listingId,
          false, // deactivate
          null,
          null
        )
        .accounts({
          seller: seller.publicKey,
          sellerTokenMint: nftMint,
          paymentTokenMint: paymentMint,
        })
        .signers([seller])
        .rpc();

      console.log("Deactivate transaction signature:", tx);

      const listingAccount = await program.account.listing.fetch(listingPda);
      assert.isFalse(listingAccount.isActive, "Listing should be inactive");

      // Reactivate for purchase test
      await program.methods
        .updateListing(
          listingId,
          true, // reactivate
          null,
          null
        )
        .accounts({
          seller: seller.publicKey,
          sellerTokenMint: nftMint,
          paymentTokenMint: paymentMint,
        })
        .signers([seller])
        .rpc();

      console.log("✅ Listing status updated successfully!");
    });

    it("Fails to update listing with no fields", async () => {
      console.log("\n=== Testing Update with No Fields ===");

      try {
        await program.methods
          .updateListing(
            listingId,
            null,
            null,
            null
          )
          .accounts({
            seller: seller.publicKey,
            sellerTokenMint: nftMint,
            paymentTokenMint: paymentMint,
          })
          .signers([seller])
          .rpc();

        assert.fail("Should have failed with NoFieldsToUpdate error");
      } catch (error) {
        console.log("Expected error:", error.message);
        assert.include(error.message, "NoFieldsToUpdate");
        console.log("✅ Correctly rejected update with no fields!");
      }
    });

    it("Successfully purchases a listing", async () => {
      console.log("\n=== Purchasing Listing ===");

      // Get updated listing (with modified price from update test)
      const listingAccount = await program.account.listing.fetch(listingPda);
      const finalPrice = listingAccount.amountRequested;

      // Check balances before purchase
      const buyerPaymentBefore = await getAccount(provider.connection, buyerPaymentAta);
      const sellerPaymentBefore = await getAccount(provider.connection, sellerPaymentAta);
      const buyerNftBefore = await getAccount(provider.connection, buyerNftAta);
      const escrowBefore = await getAccount(provider.connection, listingEscrowPda);

      console.log("Buyer payment balance before:", buyerPaymentBefore.amount.toString());
      console.log("Seller payment balance before:", sellerPaymentBefore.amount.toString());
      console.log("Buyer NFT balance before:", buyerNftBefore.amount.toString());
      console.log("Escrow NFT balance before:", escrowBefore.amount.toString());
      console.log("Purchase price:", finalPrice.toString());

      const tx = await program.methods
        .purchaseListing()
        .accounts({
          buyer: buyer.publicKey,
          seller: seller.publicKey,
          listing: listingPda,
          listingEscrow: listingEscrowPda,
          buyerTokenAta: buyerNftAta,
          buyerPaymentAta: buyerPaymentAta,
          sellerPaymentAta: sellerPaymentAta,
          sellerTokenMint: nftMint,
          paymentTokenMint: paymentMint,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([buyer])
        .rpc();

      console.log("Purchase transaction signature:", tx);

      // Check balances after purchase
      const buyerPaymentAfter = await getAccount(provider.connection, buyerPaymentAta);
      const sellerPaymentAfter = await getAccount(provider.connection, sellerPaymentAta);
      const buyerNftAfter = await getAccount(provider.connection, buyerNftAta);

      console.log("\n=== Balances After Purchase ===");
      console.log("Buyer payment balance after:", buyerPaymentAfter.amount.toString());
      console.log("Seller payment balance after:", sellerPaymentAfter.amount.toString());
      console.log("Buyer NFT balance after:", buyerNftAfter.amount.toString());

      // Verify payment transfer
      assert.equal(
        buyerPaymentBefore.amount - buyerPaymentAfter.amount,
        BigInt(finalPrice.toString()),
        "Buyer should have paid the listing price"
      );

      assert.equal(
        sellerPaymentAfter.amount - sellerPaymentBefore.amount,
        BigInt(finalPrice.toString()),
        "Seller should have received the listing price"
      );

      // Verify NFT transfer
      assert.equal(
        buyerNftAfter.amount.toString(),
        "1",
        "Buyer should have received 1 NFT"
      );

      // Verify listing is now inactive
      const listingAfter = await program.account.listing.fetch(listingPda);
      assert.isFalse(listingAfter.isActive, "Listing should be inactive after purchase");

      // Verify escrow account is closed
      try {
        await getAccount(provider.connection, listingEscrowPda);
        assert.fail("Escrow account should be closed");
      } catch (error) {
        console.log("Escrow account closed as expected");
      }

      console.log("✅ Listing purchased successfully!");
    });

    it("Fails to purchase an inactive listing", async () => {
      console.log("\n=== Testing Purchase of Inactive Listing ===");

      // Create a second listing to test inactive purchase
      const listingId2 = 2;
      
      // Mint another NFT to seller
      await mintTo(
        provider.connection,
        deployer.payer,
        nftMint,
        sellerNftAta,
        deployer.publicKey,
        1
      );

      // Derive PDAs for second listing
      const [listingPda2] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("listing"),
          nftMint.toBuffer(),
          paymentMint.toBuffer(),
          seller.publicKey.toBuffer(),
          Buffer.from([listingId2])
        ],
        program.programId
      );

      const [listingEscrowPda2] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("listing_vault"),
          listingPda2.toBuffer()
        ],
        program.programId
      );

      // Create the second listing
      await program.methods
        .listToken(listingId2, amountOffered, amountRequested)
        .accounts({
          seller: seller.publicKey,
          sellerTokenMint: nftMint,
          sellerTokenAta: sellerNftAta,
          paymentTokenMint: paymentMint,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([seller])
        .rpc();

      console.log("Created second listing:", listingPda2.toString());

      // Deactivate the listing
      await program.methods
        .updateListing(
          listingId2,
          false, // deactivate
          null,
          null
        )
        .accounts({
          seller: seller.publicKey,
          sellerTokenMint: nftMint,
          paymentTokenMint: paymentMint,
        })
        .signers([seller])
        .rpc();

      console.log("Deactivated second listing");

      // Try to purchase the inactive listing
      try {
        await program.methods
          .purchaseListing()
          .accounts({
            buyer: buyer.publicKey,
            seller: seller.publicKey,
            listing: listingPda2,
            listingEscrow: listingEscrowPda2,
            buyerTokenAta: buyerNftAta,
            buyerPaymentAta: buyerPaymentAta,
            sellerPaymentAta: sellerPaymentAta,
            sellerTokenMint: nftMint,
            paymentTokenMint: paymentMint,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([buyer])
          .rpc();

        assert.fail("Should have failed with ListingNotActive error");
      } catch (error) {
        console.log("Expected error:", error.message);
        assert.include(error.message, "ListingNotActive");
        console.log("✅ Correctly rejected inactive listing purchase!");
      }
    });
  });
});

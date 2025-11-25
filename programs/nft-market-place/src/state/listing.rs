use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct Listing {
    pub listing_id: u8, // For handling multiple listings for same token
    pub seller: Pubkey,
    pub token_mint: Pubkey,
    pub payment_mint: Pubkey,
    pub amount_requested: u64,
    pub amount_offered: u64,

    pub is_active: bool,

    pub bump: u8,
    pub escrow_bump: u8,

    pub created_at: i64,
    pub updated_at: i64
}
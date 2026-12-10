import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, StoreStatus } from "@prisma/client";
export async function GET() { try { await requireUser([Role.ADMIN]); const stores=await db.store.findMany({include:{owner:{select:{name:true,email:true,phone:true}}},orderBy:{createdAt:"desc"}}); return NextResponse.json({stores}); } catch { return NextResponse.json({error:"غير مسموح"},{status:403}); } }
export async function PATCH(req: NextRequest) { try { await requireUser([Role.ADMIN]); const {storeId,status}=await req.json(); if(!Object.values(StoreStatus).includes(status)) return NextResponse.json({error:"حالة غير صالحة"},{status:400}); const store=await db.store.update({where:{id:String(storeId)},data:{status}}); return NextResponse.json({store}); } catch { return NextResponse.json({error:"تعذر تحديث المتجر"},{status:400}); } }

from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import jwt
import bcrypt
import qrcode
import io
import base64

from database import get_db, AsyncSession
from models import User, Table, MenuItem, Order, OrderItem

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

JWT_SECRET = os.environ.get('JWT_SECRET', 'siaro-kaw-secret-key-2024')
JWT_ALGORITHM = 'HS256'

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Pydantic Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    role: Optional[str] = 'customer'

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    role: str
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    user: UserResponse

class TableCreate(BaseModel):
    table_number: int

class TableResponse(BaseModel):
    id: str
    table_number: int
    qr_code: Optional[str]
    status: str
    created_at: datetime

class MenuItemCreate(BaseModel):
    name: str
    description: Optional[str] = None
    price: float
    category: str
    image_url: Optional[str] = None
    available: bool = True

class MenuItemResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    price: float
    category: str
    image_url: Optional[str]
    available: bool
    created_at: datetime

class OrderItemCreate(BaseModel):
    menu_item_id: str
    quantity: int

class OrderItemResponse(BaseModel):
    id: str
    menu_item_id: str
    quantity: int
    price: float
    menu_item: Optional[MenuItemResponse] = None

class OrderCreate(BaseModel):
    table_id: str
    items: List[OrderItemCreate]
    notes: Optional[str] = None

class OrderResponse(BaseModel):
    id: str
    table_id: str
    status: str
    total: float
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime
    table: Optional[TableResponse] = None
    items: List[OrderItemResponse] = []

class OrderStatusUpdate(BaseModel):
    status: str

# Auth Helper Functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(user_id: str, role: str) -> str:
    payload = {
        'user_id': user_id,
        'role': role,
        'exp': datetime.now(timezone.utc) + timedelta(days=7)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: AsyncSession = Depends(get_db)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get('user_id')
        
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expired")
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

def require_admin(user: User = Depends(get_current_user)):
    if user.role != 'admin':
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return user

def require_kitchen_or_admin(user: User = Depends(get_current_user)):
    if user.role not in ['admin', 'kitchen']:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Kitchen or admin access required")
    return user

# Generate QR Code
def generate_qr_code(table_number: int) -> str:
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr_data = f"https://siaro-kaw-orders.preview.emergentagent.com/order?table={table_number}"
    qr.add_data(qr_data)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    
    buffer = io.BytesIO()
    img.save(buffer, format='PNG')
    buffer.seek(0)
    img_base64 = base64.b64encode(buffer.read()).decode('utf-8')
    return f"data:image/png;base64,{img_base64}"

# Auth Endpoints
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(data: UserRegister, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    existing_user = result.scalar_one_or_none()
    
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_pw = hash_password(data.password)
    new_user = User(email=data.email, password=hashed_pw, role=data.role)
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    
    token = create_access_token(new_user.id, new_user.role)
    user_response = UserResponse(
        id=new_user.id,
        email=new_user.email,
        role=new_user.role,
        created_at=new_user.created_at
    )
    return TokenResponse(access_token=token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(data: UserLogin, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(data.password, user.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token(user.id, user.role)
    user_response = UserResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        created_at=user.created_at
    )
    return TokenResponse(access_token=token, user=user_response)

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: User = Depends(get_current_user)):
    return UserResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        created_at=user.created_at
    )

# Table Endpoints
@api_router.post("/tables", response_model=TableResponse)
async def create_table(data: TableCreate, db: AsyncSession = Depends(get_db), user: User = Depends(require_admin)):
    result = await db.execute(select(Table).where(Table.table_number == data.table_number))
    existing = result.scalar_one_or_none()
    
    if existing:
        raise HTTPException(status_code=400, detail="Table number already exists")
    
    qr_code = generate_qr_code(data.table_number)
    new_table = Table(table_number=data.table_number, qr_code=qr_code)
    db.add(new_table)
    await db.commit()
    await db.refresh(new_table)
    
    return TableResponse(
        id=new_table.id,
        table_number=new_table.table_number,
        qr_code=new_table.qr_code,
        status=new_table.status,
        created_at=new_table.created_at
    )

@api_router.get("/tables", response_model=List[TableResponse])
async def get_tables(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Table).order_by(Table.table_number))
    tables = result.scalars().all()
    return [TableResponse(
        id=t.id,
        table_number=t.table_number,
        qr_code=t.qr_code,
        status=t.status,
        created_at=t.created_at
    ) for t in tables]

@api_router.get("/tables/{table_id}", response_model=TableResponse)
async def get_table(table_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Table).where(Table.id == table_id))
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    return TableResponse(
        id=table.id,
        table_number=table.table_number,
        qr_code=table.qr_code,
        status=table.status,
        created_at=table.created_at
    )

# Menu Item Endpoints
@api_router.post("/menu", response_model=MenuItemResponse)
async def create_menu_item(data: MenuItemCreate, db: AsyncSession = Depends(get_db), user: User = Depends(require_admin)):
    new_item = MenuItem(**data.model_dump())
    db.add(new_item)
    await db.commit()
    await db.refresh(new_item)
    
    return MenuItemResponse(
        id=new_item.id,
        name=new_item.name,
        description=new_item.description,
        price=new_item.price,
        category=new_item.category,
        image_url=new_item.image_url,
        available=new_item.available,
        created_at=new_item.created_at
    )

@api_router.get("/menu", response_model=List[MenuItemResponse])
async def get_menu_items(category: Optional[str] = None, available: Optional[bool] = None, db: AsyncSession = Depends(get_db)):
    query = select(MenuItem)
    
    if category:
        query = query.where(MenuItem.category == category)
    if available is not None:
        query = query.where(MenuItem.available == available)
    
    query = query.order_by(MenuItem.category, MenuItem.name)
    result = await db.execute(query)
    items = result.scalars().all()
    
    return [MenuItemResponse(
        id=item.id,
        name=item.name,
        description=item.description,
        price=item.price,
        category=item.category,
        image_url=item.image_url,
        available=item.available,
        created_at=item.created_at
    ) for item in items]

@api_router.put("/menu/{item_id}", response_model=MenuItemResponse)
async def update_menu_item(item_id: str, data: MenuItemCreate, db: AsyncSession = Depends(get_db), user: User = Depends(require_admin)):
    result = await db.execute(select(MenuItem).where(MenuItem.id == item_id))
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    
    await db.commit()
    await db.refresh(item)
    
    return MenuItemResponse(
        id=item.id,
        name=item.name,
        description=item.description,
        price=item.price,
        category=item.category,
        image_url=item.image_url,
        available=item.available,
        created_at=item.created_at
    )

@api_router.delete("/menu/{item_id}")
async def delete_menu_item(item_id: str, db: AsyncSession = Depends(get_db), user: User = Depends(require_admin)):
    result = await db.execute(select(MenuItem).where(MenuItem.id == item_id))
    item = result.scalar_one_or_none()
    
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    
    await db.delete(item)
    await db.commit()
    return {"message": "Menu item deleted"}

# Order Endpoints
@api_router.post("/orders", response_model=OrderResponse)
async def create_order(data: OrderCreate, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Table).where(Table.id == data.table_id))
    table = result.scalar_one_or_none()
    
    if not table:
        raise HTTPException(status_code=404, detail="Table not found")
    
    total = 0.0
    order = Order(table_id=data.table_id, notes=data.notes)
    db.add(order)
    await db.flush()
    
    for item_data in data.items:
        result = await db.execute(select(MenuItem).where(MenuItem.id == item_data.menu_item_id))
        menu_item = result.scalar_one_or_none()
        
        if not menu_item:
            raise HTTPException(status_code=404, detail=f"Menu item {item_data.menu_item_id} not found")
        
        if not menu_item.available:
            raise HTTPException(status_code=400, detail=f"{menu_item.name} is not available")
        
        item_total = menu_item.price * item_data.quantity
        total += item_total
        
        order_item = OrderItem(
            order_id=order.id,
            menu_item_id=menu_item.id,
            quantity=item_data.quantity,
            price=menu_item.price
        )
        db.add(order_item)
    
    order.total = total
    await db.commit()
    await db.refresh(order)
    
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.table), selectinload(Order.items).selectinload(OrderItem.menu_item))
        .where(Order.id == order.id)
    )
    order = result.scalar_one()
    
    return OrderResponse(
        id=order.id,
        table_id=order.table_id,
        status=order.status,
        total=order.total,
        notes=order.notes,
        created_at=order.created_at,
        updated_at=order.updated_at,
        table=TableResponse(
            id=order.table.id,
            table_number=order.table.table_number,
            qr_code=order.table.qr_code,
            status=order.table.status,
            created_at=order.table.created_at
        ) if order.table else None,
        items=[OrderItemResponse(
            id=oi.id,
            menu_item_id=oi.menu_item_id,
            quantity=oi.quantity,
            price=oi.price,
            menu_item=MenuItemResponse(
                id=oi.menu_item.id,
                name=oi.menu_item.name,
                description=oi.menu_item.description,
                price=oi.menu_item.price,
                category=oi.menu_item.category,
                image_url=oi.menu_item.image_url,
                available=oi.menu_item.available,
                created_at=oi.menu_item.created_at
            ) if oi.menu_item else None
        ) for oi in order.items]
    )

@api_router.get("/orders", response_model=List[OrderResponse])
async def get_orders(status_filter: Optional[str] = None, db: AsyncSession = Depends(get_db)):
    query = select(Order).options(
        selectinload(Order.table),
        selectinload(Order.items).selectinload(OrderItem.menu_item)
    )
    
    if status_filter:
        query = query.where(Order.status == status_filter)
    
    query = query.order_by(Order.created_at.desc())
    result = await db.execute(query)
    orders = result.scalars().all()
    
    return [OrderResponse(
        id=order.id,
        table_id=order.table_id,
        status=order.status,
        total=order.total,
        notes=order.notes,
        created_at=order.created_at,
        updated_at=order.updated_at,
        table=TableResponse(
            id=order.table.id,
            table_number=order.table.table_number,
            qr_code=order.table.qr_code,
            status=order.table.status,
            created_at=order.table.created_at
        ) if order.table else None,
        items=[OrderItemResponse(
            id=oi.id,
            menu_item_id=oi.menu_item_id,
            quantity=oi.quantity,
            price=oi.price,
            menu_item=MenuItemResponse(
                id=oi.menu_item.id,
                name=oi.menu_item.name,
                description=oi.menu_item.description,
                price=oi.menu_item.price,
                category=oi.menu_item.category,
                image_url=oi.menu_item.image_url,
                available=oi.menu_item.available,
                created_at=oi.menu_item.created_at
            ) if oi.menu_item else None
        ) for oi in order.items]
    ) for order in orders]

@api_router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_order(order_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.table), selectinload(Order.items).selectinload(OrderItem.menu_item))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    return OrderResponse(
        id=order.id,
        table_id=order.table_id,
        status=order.status,
        total=order.total,
        notes=order.notes,
        created_at=order.created_at,
        updated_at=order.updated_at,
        table=TableResponse(
            id=order.table.id,
            table_number=order.table.table_number,
            qr_code=order.table.qr_code,
            status=order.table.status,
            created_at=order.table.created_at
        ) if order.table else None,
        items=[OrderItemResponse(
            id=oi.id,
            menu_item_id=oi.menu_item_id,
            quantity=oi.quantity,
            price=oi.price,
            menu_item=MenuItemResponse(
                id=oi.menu_item.id,
                name=oi.menu_item.name,
                description=oi.menu_item.description,
                price=oi.menu_item.price,
                category=oi.menu_item.category,
                image_url=oi.menu_item.image_url,
                available=oi.menu_item.available,
                created_at=oi.menu_item.created_at
            ) if oi.menu_item else None
        ) for oi in order.items]
    )

@api_router.patch("/orders/{order_id}/status", response_model=OrderResponse)
async def update_order_status(order_id: str, data: OrderStatusUpdate, db: AsyncSession = Depends(get_db), user: User = Depends(require_kitchen_or_admin)):
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.table), selectinload(Order.items).selectinload(OrderItem.menu_item))
        .where(Order.id == order_id)
    )
    order = result.scalar_one_or_none()
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    order.status = data.status
    order.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(order)
    
    return OrderResponse(
        id=order.id,
        table_id=order.table_id,
        status=order.status,
        total=order.total,
        notes=order.notes,
        created_at=order.created_at,
        updated_at=order.updated_at,
        table=TableResponse(
            id=order.table.id,
            table_number=order.table.table_number,
            qr_code=order.table.qr_code,
            status=order.table.status,
            created_at=order.table.created_at
        ) if order.table else None,
        items=[OrderItemResponse(
            id=oi.id,
            menu_item_id=oi.menu_item_id,
            quantity=oi.quantity,
            price=oi.price,
            menu_item=MenuItemResponse(
                id=oi.menu_item.id,
                name=oi.menu_item.name,
                description=oi.menu_item.description,
                price=oi.menu_item.price,
                category=oi.menu_item.category,
                image_url=oi.menu_item.image_url,
                available=oi.menu_item.available,
                created_at=oi.menu_item.created_at
            ) if oi.menu_item else None
        ) for oi in order.items]
    )

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db():
    pass
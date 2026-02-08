from sqlalchemy import Column, String, Float, Boolean, Integer, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from database import Base
import uuid
from datetime import datetime, timezone

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = 'users'
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password = Column(String(255), nullable=False)
    role = Column(String(50), default='customer', index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

class Table(Base):
    __tablename__ = 'tables'
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    table_number = Column(Integer, unique=True, nullable=False, index=True)
    qr_code = Column(Text, nullable=True)
    status = Column(String(50), default='available', index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    orders = relationship('Order', back_populates='table', cascade='all, delete-orphan')

class MenuItem(Base):
    __tablename__ = 'menu_items'
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    price = Column(Float, nullable=False)
    category = Column(String(100), nullable=False, index=True)
    image_url = Column(Text, nullable=True)
    available = Column(Boolean, default=True, index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    
    order_items = relationship('OrderItem', back_populates='menu_item')

class Order(Base):
    __tablename__ = 'orders'
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    table_id = Column(String(36), ForeignKey('tables.id', ondelete='CASCADE'), index=True)
    status = Column(String(50), default='pending', index=True)
    total = Column(Float, default=0.0)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    
    table = relationship('Table', back_populates='orders')
    items = relationship('OrderItem', back_populates='order', cascade='all, delete-orphan')

class OrderItem(Base):
    __tablename__ = 'order_items'
    
    id = Column(String(36), primary_key=True, default=generate_uuid)
    order_id = Column(String(36), ForeignKey('orders.id', ondelete='CASCADE'), index=True)
    menu_item_id = Column(String(36), ForeignKey('menu_items.id', ondelete='CASCADE'), index=True)
    quantity = Column(Integer, nullable=False)
    price = Column(Float, nullable=False)
    
    order = relationship('Order', back_populates='items')
    menu_item = relationship('MenuItem', back_populates='order_items')
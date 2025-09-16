from enum import Enum


class ChatEventType(str, Enum):
    NEW_MESSAGE = "newMessage"
    MESSAGE_DELETED = "messageDeleted"
    CHAT_WIPED = "chatWiped"

import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ActionSheet, {FlatList, SheetManager, SheetProps} from 'react-native-actions-sheet';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {myColors} from '../../../constants/theme';
import font from '../../../constants/font.style';
import {normalize} from '../../../utils/responsive';
import {EMOJIES, groupReactions} from '../../../constants/reactions';
import ProfilePlaceholder from '../../../components/ProfilePlaceholder';
import CloseIcon from '../../../assets/icons/svg/CloseIcon';
import TrashIcon from '../../../assets/icons/svg/TrashIcon';
import EditIcon from '../../../assets/icons/svg/EditIcon';
import SendIcon from '../../../assets/icons/svg/SendIcon';
import {getUserSocket} from '../../../services/socket';
import {
  createMessageComment,
  deleteMessageComment,
  deleteMessageCommentReaction,
  getMessageComments,
  reactMessageComment,
  updateMessageComment,
} from '../../../services/V1/Chat';

const MAX_COMMENT_LENGTH = 1000;
const PAGE_SIZE = 100;

const errorMessage = (e: any) => {
  const status = e?.statusCode ?? e?.status;
  if (status === 403) return "You're not allowed to do that.";
  if (status === 404) return 'This comment no longer exists.';
  return e?.message ?? 'Something went wrong.';
};

// react-native-actions-sheet fully unmounts a sheet's body when it's hidden, so
// CommentsSheet remounts from scratch on every open — a bare useState would lose
// a just-created comment if the sheet is reopened before the backend's own read
// (or a replica) catches up with the write. This cache survives that remount and
// the fetch below merges into it instead of overwriting, so a comment we know we
// created never visibly disappears even if a fast refetch doesn't echo it back yet.
const commentsCache = new Map<string, any[]>();

// <Sheets /> is mounted above the Redux <Provider> in App.tsx, so hooks like
// useAppSelector have no context here — everything this sheet needs comes via payload.
function CommentsSheet(props: SheetProps<'comments-sheet'>) {
  const messageId = props.payload?.messageId;
  const chatUser = props.payload?.chatUser ?? [];
  const userId = props.payload?.userId;
  const isAdmin = !!props.payload?.isAdmin;
  const onCountChange = props.payload?.onCountChange;

  const [comments, setComments] = useState<any[]>(
    () => commentsCache.get(messageId) ?? [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [text, setText] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [editingComment, setEditingComment] = useState<any>(null);
  const [openReactionPicker, setOpenReactionPicker] = useState<string | boolean>(
    false,
  );
  const listRef = useRef<React.ElementRef<typeof FlatList>>(null);

  const updateComments = (updater: (prev: any[]) => any[]) => {
    setComments(prev => {
      const next = updater(prev);
      if (messageId) commentsCache.set(messageId, next);
      return next;
    });
  };

  const refreshFirstPage = (isCancelled: () => boolean) => {
    if (!messageId) return;
    setIsLoading(true);
    setIsError(false);
    getMessageComments({messageId, page: 0, take: PAGE_SIZE})
      .then((res: any) => {
        if (isCancelled()) return;
        const fetched = res?.data?.data ?? [];
        setPage(0);
        setHasMore(fetched.length === PAGE_SIZE);
        updateComments(prev => {
          const fetchedIds = new Set(fetched.map((c: any) => c._id));
       
          const notYetReflected = prev.filter(
            c => c._id && !fetchedIds.has(c._id),
          );
          return [...fetched, ...notYetReflected];
        });
      })
      .catch(() => {
        if (!isCancelled()) setIsError(true);
      })
      .finally(() => {
        if (!isCancelled()) setIsLoading(false);
      });
  };

  useEffect(() => {
    if (!messageId) return;
    let cancelled = false;
    refreshFirstPage(() => cancelled);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageId]);

  const loadMore = () => {
    if (!messageId || isLoading || isLoadingMore || !hasMore) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    getMessageComments({messageId, page: nextPage, take: PAGE_SIZE})
      .then((res: any) => {
        const fetched = res?.data?.data ?? [];
        setPage(nextPage);
        setHasMore(fetched.length === PAGE_SIZE);
        updateComments(prev => {
          const existingIds = new Set(prev.map((c: any) => c._id));
          const newOnes = fetched.filter((c: any) => !existingIds.has(c._id));
          return [...prev, ...newOnes];
        });
      })
      .catch(() => {
        Toast.show({type: 'error', text2: "Couldn't load more comments."});
      })
      .finally(() => {
        setIsLoadingMore(false);
      });
  };

  // The badge on the message bubble is kept in sync by a fragile +1/-1 socket
  // delta (Index.tsx) that permanently drifts if a single event is missed
  // (screen not mounted, app backgrounded, reconnect gap...). Reporting our
  // own exact list length here — the authoritative source once this sheet has
  // loaded — self-corrects that drift every time the sheet is opened.
  useEffect(() => {
    if (!messageId || isLoading) return;
    onCountChange?.(comments.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments.length, messageId, isLoading]);

  useEffect(() => {
    if (!userId || !messageId) return;
    const socket = getUserSocket(userId);

    const belongsHere = (data: any) =>
      String(data?.messageId ?? data?.mid) === String(messageId);

    const onNewComment = (data: any) => {
      if (!belongsHere(data) || !data?.comment) return;
      updateComments(old =>
        old.some(c => c._id === data.comment._id)
          ? old
          : [...old, data.comment],
      );
    };

    const onCommentUpdated = (data: any) => {
      if (!belongsHere(data) || !data?.comment) return;
      updateComments(old =>
        old.map(c => (c._id === data.comment._id ? data.comment : c)),
      );
    };

    const onCommentDeleted = (data: any) => {
      if (!belongsHere(data)) return;
      const commentId = data?.commentId ?? data?.comment?._id;
      updateComments(old => old.filter(c => c._id !== commentId));
    };

    // socket.io auto-reconnects on its own, but anything emitted while it was
    // down is gone for good — re-pull page 0 once we're back so a dropped
    // connection can't leave this sheet silently stale.
    const onReconnect = () => refreshFirstPage(() => false);

    socket.on('new_comment', onNewComment);
    socket.on('comment_updated', onCommentUpdated);
    socket.on('comment_deleted', onCommentDeleted);
    socket.on('connect', onReconnect);

    return () => {
      socket.off('new_comment', onNewComment);
      socket.off('comment_updated', onCommentUpdated);
      socket.off('comment_deleted', onCommentDeleted);
      socket.off('connect', onReconnect);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, messageId]);

  const handleSend = async () => {
    const body = text.trim();
    if (!body || !messageId || isPosting) return;
    if (body.length > MAX_COMMENT_LENGTH) {
      Toast.show({type: 'error', text2: 'Comment is too long'});
      return;
    }
    setText('');
    setIsPosting(true);
    try {
      const res: any = await createMessageComment({messageId, text: body});
      const created = res?.data?.data ?? res?.data;
      if (created?._id) {
        updateComments(old =>
          old.some(c => c._id === created._id) ? old : [...old, created],
        );
      }
    } catch (e: any) {
      setText(body);
      Toast.show({type: 'error', text2: errorMessage(e)});
    } finally {
      setIsPosting(false);
    }
  };

  const startEdit = (comment: any) => {
    setEditingComment(comment);
    setText(comment.text ?? '');
  };

  const cancelEdit = () => {
    setEditingComment(null);
    setText('');
  };

  const handleUpdate = async () => {
    const body = text.trim();
    if (!body || !editingComment || isPosting) return;
    if (body.length > MAX_COMMENT_LENGTH) {
      Toast.show({type: 'error', text2: 'Comment is too long'});
      return;
    }
    const commentId = editingComment._id;
    const previousText = editingComment.text;
    setText('');
    setEditingComment(null);
    setIsPosting(true);
    updateComments(old =>
      old.map(c => (c._id === commentId ? {...c, text: body} : c)),
    );
    try {
      await updateMessageComment({commentId, text: body});
    } catch (e: any) {
      updateComments(old =>
        old.map(c => (c._id === commentId ? {...c, text: previousText} : c)),
      );
      Toast.show({type: 'error', text2: errorMessage(e)});
    } finally {
      setIsPosting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    const previous = comments;
    updateComments(old => old.filter(c => c._id !== commentId));
    try {
      await deleteMessageComment({commentId});
    } catch (e: any) {
      updateComments(() => previous);
      Toast.show({type: 'error', text2: errorMessage(e)});
    }
  };

  const patchCommentReactions = (
    commentId: string,
    updater: (reactions: any[]) => any[],
  ) => {
    updateComments(old =>
      old.map(c =>
        c._id === commentId ? {...c, reactions: updater(c.reactions ?? [])} : c,
      ),
    );
  };

  const toggleCommentReaction = async (comment: any, code: number) => {
    const myUserId = userId;
    if (code == null || myUserId == null) return;

    const previousReactions = comment.reactions ?? [];
    const alreadyReacted = previousReactions.find(
      (r: any) => Number(r.userId) === Number(myUserId),
    );
    const isSameReaction =
      alreadyReacted && Number(alreadyReacted.reactId) === code;
    setOpenReactionPicker(false);

    if (isSameReaction) {
      patchCommentReactions(comment._id, r =>
        r.filter((x: any) => Number(x.userId) !== Number(myUserId)),
      );
      try {
        await deleteMessageCommentReaction({commentId: comment._id});
      } catch (e: any) {
        patchCommentReactions(comment._id, () => previousReactions);
        Toast.show({type: 'error', text2: errorMessage(e)});
      }
    } else {
      patchCommentReactions(comment._id, r => [
        ...r.filter((x: any) => Number(x.userId) !== Number(myUserId)),
        {userId: myUserId, reactId: code},
      ]);
      try {
        await reactMessageComment({commentId: comment._id, code});
      } catch (e: any) {
        patchCommentReactions(comment._id, () => previousReactions);
        Toast.show({type: 'error', text2: errorMessage(e)});
      }
    }
  };

  return (
    <ActionSheet
      gestureEnabled
      isModal={false}
      keyboardHandlerEnabled
      containerStyle={{maxHeight: '85%'}}>
      <View style={styles.header}>
        <Text style={styles.title}>Comments ({comments.length})</Text>
        <TouchableOpacity
          style={styles.closeBtn}
          onPress={() => SheetManager.hide('comments-sheet')}
          accessibilityLabel="Close"
          accessibilityRole="button">
          <CloseIcon width={16} height={16} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        ref={listRef}
        data={comments}
        keyExtractor={(c: any) => c._id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          isLoadingMore ? (
            <ActivityIndicator
              color={myColors.primary}
              style={{marginVertical: normalize(12)}}
            />
          ) : null
        }
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator
              color={myColors.primary}
              style={{marginVertical: normalize(24)}}
            />
          ) : isError ? (
            <Text style={styles.emptyTxt}>
              Couldn't load comments. Please try again.
            </Text>
          ) : (
            <Text style={styles.emptyTxt}>
              No comments yet. Be the first to say something.
            </Text>
          )
        }
        renderItem={({item: c}: {item: any}) => {
          const commentUserId = c?.user?._id ?? c?.userId;
          const uinfo = chatUser?.find(
            (u: any) => String(u.id) === String(commentUserId),
          );
          const commentUserName =
            c?.user?.name || uinfo?.firstName || 'Deleted user';
          const commentUserAvatar = c?.user?.avatar || uinfo?.profileImage;
          const isOwnComment = String(commentUserId) === String(userId);
          const canDelete = isAdmin || isOwnComment;
          const reactionGroups = groupReactions(c?.reactions);

          return (
            <View style={styles.commentRow}>
              {commentUserAvatar ? (
                <FastImage
                  source={{uri: commentUserAvatar}}
                  style={styles.avatar}
                />
              ) : (
                <ProfilePlaceholder width={32} height={32} />
              )}
              <View style={styles.commentBody}>
                <Text style={styles.commentUser}>{commentUserName}</Text>
                <Text style={styles.commentTxt}>{c.text}</Text>

                {reactionGroups.length > 0 && (
                  <View style={styles.reactionGroupsRow}>
                    {reactionGroups.map(g => (
                      <TouchableOpacity
                        key={g.reactId}
                        style={styles.reactionGroupPill}
                        onPress={() => toggleCommentReaction(c, g.reactId)}>
                        <Text style={styles.reactionGroupTxt}>
                          {g.icon} {g.count}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    onPress={() =>
                      setOpenReactionPicker(
                        openReactionPicker === c._id ? false : c._id,
                      )
                    }>
                    <Text style={styles.reactBtnTxt}>😊</Text>
                  </TouchableOpacity>
                  {isOwnComment && (
                    <TouchableOpacity onPress={() => startEdit(c)}>
                      <EditIcon width={16} height={16} color="#9CA3AF" />
                    </TouchableOpacity>
                  )}
                  {canDelete && (
                    <TouchableOpacity onPress={() => handleDelete(c._id)}>
                      <TrashIcon width={16} height={16} color="#9CA3AF" />
                    </TouchableOpacity>
                  )}
                </View>

                {openReactionPicker === c._id && (
                  <View style={styles.pickerRow}>
                    {EMOJIES.map(e => (
                      <TouchableOpacity
                        key={e.code}
                        onPress={() => toggleCommentReaction(c, e.code)}>
                        <Text style={styles.pickerEmoji}>{e.icon}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />

      {editingComment && (
        <View style={styles.editingBanner}>
          <Text style={styles.editingBannerTxt}>Editing comment</Text>
          <TouchableOpacity onPress={cancelEdit}>
            <Text style={styles.editingBannerCancel}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={editingComment ? 'Edit comment...' : 'Message'}
          placeholderTextColor={myColors.neutral40}
          value={text}
          editable={!isPosting}
          maxLength={MAX_COMMENT_LENGTH}
          multiline
          onChangeText={setText}
          onSubmitEditing={editingComment ? handleUpdate : handleSend}
        />
        {isPosting ? (
          <ActivityIndicator color={myColors.primary} />
        ) : (
          <TouchableOpacity
            disabled={!text.trim()}
            style={styles.sendBtn}
            onPress={editingComment ? handleUpdate : handleSend}>
            <SendIcon
              width={22}
              height={22}
              color={text.trim() ? myColors.primary : myColors.neutral70}
            />
          </TouchableOpacity>
        )}
      </View>
    </ActionSheet>
  );
}

export default CommentsSheet;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: normalize(56),
    paddingHorizontal: normalize(16),
    borderBottomWidth: 1,
    borderBottomColor: myColors.neutral90,
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(16),
    color: myColors.neutral,
  },
  closeBtn: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(10),
    backgroundColor: myColors.neutral40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    minHeight: normalize(120),
  },
  listContent: {
    padding: normalize(16),
    flexGrow: 1,
  },
  emptyTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral40,
    textAlign: 'center',
    marginTop: normalize(24),
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(8),
    marginBottom: normalize(16),
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  commentBody: {
    flex: 1,
  },
  commentUser: {
    fontFamily: font[700],
    fontSize: normalize(13),
    color: myColors.neutral30,
  },
  commentTxt: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral30,
    marginTop: normalize(2),
  },
  reactionGroupsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(6),
    marginTop: normalize(6),
  },
  reactionGroupPill: {
    borderWidth: 1,
    borderColor: myColors.primary,
    backgroundColor: '#F7F7FA',
    borderRadius: normalize(12),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
  },
  reactionGroupTxt: {
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    marginTop: normalize(6),
  },
  reactBtnTxt: {
    fontSize: normalize(16),
  },
  pickerRow: {
    flexDirection: 'row',
    gap: normalize(8),
    marginTop: normalize(8),
    padding: normalize(8),
    borderRadius: normalize(12),
    backgroundColor: '#F7F7FA',
    alignSelf: 'flex-start',
  },
  pickerEmoji: {
    fontSize: normalize(20),
  },
  editingBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    paddingTop: normalize(8),
  },
  editingBannerTxt: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.primary,
  },
  editingBannerCancel: {
    fontFamily: font[500],
    fontSize: normalize(12),
    color: myColors.neutral40,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: normalize(8),
    padding: normalize(12),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  input: {
    flex: 1,
    maxHeight: normalize(100),
    borderRadius: normalize(10),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    fontFamily: font[400],
    fontSize: normalize(14),
    color: myColors.neutral,
  },
  sendBtn: {
    width: normalize(40),
    height: normalize(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
